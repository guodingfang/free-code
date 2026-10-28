#!/usr/bin/env node
/**
 * 接口契约审计：把前端「实际调用的接口」与 OpenAPI 规格做双向比对。
 *
 * 为什么存在：前端调用点散在三个 app 的 src/api 与 packages/store 里，后端接口变了没有任何
 * 机制告诉你「谁在调已经不存在的接口」或「哪个规格接口没人用」。本脚本补上这层。
 *
 * **规格实时从后端拉**（两个服务的 `/v3/api-docs` 就地合并），仓库里不留快照 ——
 * 后端是唯一事实来源，落盘的副本只会陈旧，然后被当成事实引用。这是刻意的：
 * 宁可因为拉不到规格而失败（退出 2），也不要拿一份不知道多旧的副本给出"没问题"的结论。
 *
 * 三条设计约束（都是踩过的坑，不要"优化"掉）：
 *
 *  1. **调用点抽取必须走 TypeScript 编译器 AST，不能用正则。** 本仓里正则已被证明会错：
 *     - `post<ListResult<TemplateItem>>('/x')` 嵌套泛型，`<[^>]*>` 会停在里层 `>`
 *     - `pageApiClient.post(\n  '/auth/exchange', ...)` 跨行，按行扫会漏
 *     - `packages/components` / `interceptors.ts` 里的 `get(data, path)` 是 lodash 的，
 *       按名字正则匹配会大量假阳性
 *     AST 还能顺带拿到「函数名 + 行号」，正则做不到。
 *
 *  2. **只看 import 来源，不看名字。** 只有从 `./request` 引入的 get/post 才算信封辅助函数，
 *     只有从 `@free-code/utils`(/pageApiRequest) 引入的 pageApiClient 才算 HTTP 客户端。这是区分
 *     lodash `get` 与 API `get` 的唯一可靠依据。
 *
 *  3. **只报告，不改代码。** 没有 --fix，也不会有。本脚本的职责是给出事实和位置，
 *     改与不改由人判断。
 *
 * 用法：
 *   node .claude/skills/api-spec-sync/scripts/sync-api-spec.mjs                 # 审计（人读格式）
 *   node .claude/skills/api-spec-sync/scripts/sync-api-spec.mjs --check        # 审计（CI 精简格式）
 *   node .claude/skills/api-spec-sync/scripts/sync-api-spec.mjs --json         # 审计（JSON）
 *   node .claude/skills/api-spec-sync/scripts/sync-api-spec.mjs --path users   # 看某个接口的完整契约
 *   node .claude/skills/api-spec-sync/scripts/sync-api-spec.mjs --markdown     # 规格转 Markdown 到 stdout
 *
 * 退出码：0 = 无未白名单化的发现；1 = 有发现；2 = 硬错误（规格拉不到 / allowlist 不合法 / 代码解析失败）
 */

import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, resolve, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
// .claude/skills/api-spec-sync/scripts → 上溯 4 层到仓库根
const REPO_ROOT = resolve(SCRIPT_DIR, '../../../..');

const requireFromRepo = createRequire(join(REPO_ROOT, 'package.json'));
const ts = requireFromRepo('typescript');

const ALLOWLIST_PATH = join(SCRIPT_DIR, '..', 'allowlist.json');

/**
 * 后端两个服务的 `/v3/api-docs`。规格**只从这两处实时拉**，不落盘。
 *
 * 地址可用环境变量覆盖（逗号分隔），后端换机器时不必改脚本：
 *   API_SPEC_SERVICES=http://10.0.0.5:8081/v3/api-docs,http://10.0.0.5:8082/v3/api-docs
 */
const DEFAULT_REMOTE_URLS = ['http://192.168.9.147:8081/v3/api-docs', 'http://192.168.9.147:8082/v3/api-docs'];
const REMOTE_SERVICES = (process.env.API_SPEC_SERVICES || DEFAULT_REMOTE_URLS.join(','))
  .split(',')
  .map((url) => url.trim())
  .filter(Boolean)
  .map((url, index) => ({
    label: url.includes(':8081') ? 'free-system' : url.includes(':8082') ? 'free-page' : `service-${index + 1}`,
    url,
  }));
/** 容器健康探针：网关没为它配路由，前端访问不到，放进面向前端的文档只会造成困惑 */
const DROP_PATHS = new Set(['/health']);
/** 网关白名单（不需要 token 的接口） */
const PUBLIC_EXACT_PATHS = new Set(['/api/auth/login', '/api/auth/refresh', '/api/auth/logout', '/api/auth/exchange']);
const PUBLIC_PATH_PREFIXES = ['/api/demo'];

/**
 * 前端调用点的扫描根。
 * 注意 packages/store 是必需的 —— `store/src/modules/*.ts` 绕过了各 app 的 get/post 包装，
 * 直接用裸 pageApiClient（dict.ts / page.ts / user.ts / component.ts 都是），漏掉它会大面积漏报。
 */
const SCAN_ROOTS = [
  'apps/admin/src',
  'apps/editor/src',
  'apps/renderer/src',
  'packages/store/src',
  'packages/utils/src',
];
/** 递归时跳过的目录 */
const SKIP_DIRS = new Set(['node_modules', 'dist', '.turbo', 'coverage']);

/** 引入「信封辅助函数」的模块：各 app 的 src/api/request.ts */
const REQUEST_MODULE_PATTERN = /(^|\/)request$/;
/** 信封辅助函数名 → HTTP 方法。只认这两个：正式后端契约仅允许 GET / POST。 */
const HELPER_METHODS = new Map([
  ['get', 'GET'],
  ['post', 'POST'],
]);
/** 引入 pageApiClient 的模块 */
const HTTP_CLIENT_MODULE_PATTERN = /^@free-code\/utils(\/pageApiRequest)?$/;
/** pageApiClient 上走字面量路径的方法 */
const HTTP_CLIENT_METHODS = new Map([
  ['get', 'GET'],
  ['post', 'POST'],
  ['put', 'PUT'],
  ['patch', 'PATCH'],
  ['delete', 'DELETE'],
]);

// ───────────────────────────── 命令行 ─────────────────────────────

function parseArgs(argv) {
  const options = {
    mode: 'audit', // audit | path | markdown
    format: 'human', // human | check | json
    pathKeyword: '',
  };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--check') options.format = 'check';
    else if (argument === '--json') options.format = 'json';
    else if (argument === '--markdown') options.mode = 'markdown';
    else if (argument === '--path') {
      options.pathKeyword = argv[index + 1] || '';
      index += 1;
      if (!options.pathKeyword) throw new HardError('--path 后面要跟一个关键词，例如 --path users');
      // --path 只是加一个过滤关键词；只有当模式还没被 --markdown 定下来时才切到详情视图。
      // 否则 `--markdown --path X` 会被后来的 --path 覆盖成详情视图（参数顺序陷阱）。
      if (options.mode === 'audit') options.mode = 'path';
    } else if (argument === '--help' || argument === '-h') {
      options.mode = 'help';
    } else {
      throw new HardError(`未知参数：${argument}\n用 --help 看用法。`);
    }
  }
  return options;
}

class HardError extends Error {}

// ───────────────────────────── 规格载入 ─────────────────────────────

function readJson(filePath) {
  return JSON.parse(readFileSync(filePath, 'utf8'));
}

/**
 * 把两个服务的规格合并成一份：
 * 剔除 /health、白名单接口标 security:[]、tags 与 schemas 按名去重（同名不同定义则报错）。
 */
function mergeRemoteSpecs(specs) {
  const merged = {
    openapi: '3.0.3',
    info: { title: 'Free-Code 低代码平台 API', version: '(remote)' },
    servers: [{ url: 'http://localhost:8080', description: '网关统一入口（推荐）' }],
    tags: [],
    paths: {},
    components: { schemas: {} },
    security: [{ bearerAuth: [] }],
  };
  const seenTagNames = new Set();

  for (const spec of specs) {
    for (const tag of spec.tags || []) {
      if (!seenTagNames.has(tag.name)) {
        seenTagNames.add(tag.name);
        merged.tags.push(tag);
      }
    }
    for (const [specPath, pathItem] of Object.entries(spec.paths || {})) {
      if (DROP_PATHS.has(specPath)) continue;
      if (merged.paths[specPath]) {
        throw new HardError(`路径冲突：${specPath} 在两个服务规格中都存在，需先人工裁决语义是否一致。`);
      }
      const isPublic =
        PUBLIC_EXACT_PATHS.has(specPath) || PUBLIC_PATH_PREFIXES.some((prefix) => specPath.startsWith(prefix));
      if (isPublic) {
        for (const operation of Object.values(pathItem)) {
          if (operation && typeof operation === 'object' && operation.responses) operation.security = [];
        }
      }
      merged.paths[specPath] = pathItem;
    }
    for (const [bucketName, bucket] of Object.entries(spec.components || {})) {
      const target = (merged.components[bucketName] = merged.components[bucketName] || {});
      for (const [name, definition] of Object.entries(bucket)) {
        if (target[name] && JSON.stringify(target[name]) !== JSON.stringify(definition)) {
          throw new HardError(`components.${bucketName}.${name} 在两个服务中定义不同，合并会产生歧义。`);
        }
        target[name] = definition;
      }
    }
  }
  return merged;
}

/**
 * 拉取两个服务的规格并合并。规格是唯一事实来源，所以**没有兜底**：
 * 拉不到就硬失败（退出 2），绝不用陈旧副本给出"没问题"的结论。
 */
async function loadRemoteSpecs() {
  if (REMOTE_SERVICES.length === 0) {
    throw new HardError('没有可拉取的服务地址 —— 检查 API_SPEC_SERVICES。');
  }
  const specs = [];
  for (const service of REMOTE_SERVICES) {
    let response;
    try {
      response = await fetch(service.url, { signal: AbortSignal.timeout(20000) });
    } catch (error) {
      throw new HardError(
        `拉取 ${service.label} 规格失败：${service.url}\n  ${error.message}\n` +
          '  确认服务在运行、本机能访问该地址；换机器用 API_SPEC_SERVICES 覆盖。',
      );
    }
    if (!response.ok) throw new HardError(`${service.url} 返回 HTTP ${response.status}`);
    specs.push(await response.json());
  }
  return mergeRemoteSpecs(specs);
}

// ───────────────────────────── 规格索引 ─────────────────────────────

const HTTP_METHOD_NAMES = new Set(['get', 'post', 'put', 'patch', 'delete', 'head', 'options', 'trace']);

function resolveRef(spec, schema) {
  if (!schema || !schema.$ref) return schema;
  const name = schema.$ref.split('/').pop();
  return (spec.components?.schemas || {})[name] || schema;
}

/** 展开 schema 的字段表（解析一层 $ref + 数组元素），供 --path 展示 */
function describeSchema(spec, schema, seenRefs = new Set()) {
  const resolved = resolveRef(spec, schema);
  if (!resolved) return { kind: 'unknown', fields: [] };
  if (resolved.type === 'array') {
    const inner = describeSchema(spec, resolved.items, seenRefs);
    return { kind: 'array', arrayOf: inner };
  }
  if (resolved.properties) {
    const refName = schema && schema.$ref ? schema.$ref.split('/').pop() : '';
    if (refName) {
      if (seenRefs.has(refName)) return { kind: 'object', name: refName, fields: [], cyclic: true };
      seenRefs.add(refName);
    }
    const fields = Object.entries(resolved.properties).map(([fieldName, fieldSchema]) => {
      const fieldResolved = resolveRef(spec, fieldSchema);
      return {
        name: fieldName,
        type: fieldResolved?.type || (fieldSchema.$ref ? fieldSchema.$ref.split('/').pop() : 'unknown'),
        format: fieldResolved?.format || '',
        description: fieldResolved?.description || '',
        required: (resolved.required || []).includes(fieldName),
        enumValues: fieldResolved?.enum || null,
        // 原始子 schema 留着，渲染时才能下钻展开这个字段（见 renderSchemaFields）
        raw: fieldSchema,
      };
    });
    return { kind: 'object', name: refName, fields, cyclic: false };
  }
  return { kind: resolved.type || 'unknown', fields: [] };
}

/**
 * 剥掉 `{ code, data, message }` 信封，返回真正承载业务数据的 schema。
 * 不剥的话每个接口的「响应 data」都会显示成 code/data/message 三行 —— 等于没显示，
 * 而读文档的人真正要看的是 data 里面的字段。
 */
function unwrapEnvelope(spec, responseSchema) {
  const resolved = resolveRef(spec, responseSchema);
  const properties = resolved && resolved.properties;
  if (!properties) return { schema: responseSchema, unwrapped: false };
  if (!('code' in properties) || !('data' in properties) || !('message' in properties)) {
    return { schema: responseSchema, unwrapped: false };
  }
  return { schema: properties.data, unwrapped: true };
}

/** 把规格拍平成 (METHOD, path) → 操作详情 的索引 */
function buildSpecIndex(spec) {
  const operations = new Map();
  for (const [specPath, pathItem] of Object.entries(spec.paths || {})) {
    for (const [methodName, operation] of Object.entries(pathItem || {})) {
      if (!HTTP_METHOD_NAMES.has(methodName)) continue;
      if (!operation || typeof operation !== 'object' || !operation.responses) continue;
      const key = `${methodName.toUpperCase()} ${specPath}`;
      const responseSchema =
        operation.responses['200']?.content?.['*/*']?.schema ||
        operation.responses['200']?.content?.['application/json']?.schema ||
        null;
      const unwrappedResponse = unwrapEnvelope(spec, responseSchema);
      operations.set(key, {
        key,
        method: methodName.toUpperCase(),
        path: specPath,
        operationId: operation.operationId || '',
        tags: operation.tags || [],
        summary: operation.summary || '',
        description: operation.description || '',
        parameters: operation.parameters || [],
        requestBodySchema:
          operation.requestBody?.content?.['*/*']?.schema ||
          operation.requestBody?.content?.['application/json']?.schema ||
          null,
        requestBodyRequired: Boolean(operation.requestBody?.required),
        responseSchema,
        responseDataSchema: unwrappedResponse.schema,
        responseDataUnwrapped: unwrappedResponse.unwrapped,
        isPublic: Array.isArray(operation.security) && operation.security.length === 0,
      });
    }
  }
  return operations;
}

// ───────────────────────────── 调用点抽取（AST） ─────────────────────────────

function collectSourceFiles(rootDir) {
  const found = [];
  const walk = (currentDir) => {
    let entries;
    try {
      entries = readdirSync(currentDir, { withFileTypes: true });
    } catch {
      return; // 目录不存在（如某个 app 尚未创建）→ 跳过，不视为错误
    }
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (SKIP_DIRS.has(entry.name)) continue;
        walk(join(currentDir, entry.name));
      } else {
        const extension = extname(entry.name);
        if (extension === '.ts' || extension === '.tsx') found.push(join(currentDir, entry.name));
      }
    }
  };
  walk(rootDir);
  return found;
}

/**
 * 从 import 声明里认出「哪些本地名字是信封辅助函数」「哪些是 pageApiClient」。
 * 只看来源模块，不看名字 —— 这是区分 lodash `get` 与 API `get` 的唯一可靠依据。
 */
function readImports(sourceFile) {
  const helperMethods = new Map();
  const httpClientNames = new Set();

  for (const statement of sourceFile.statements) {
    if (!ts.isImportDeclaration(statement)) continue;
    const moduleSpecifier = statement.moduleSpecifier;
    if (!ts.isStringLiteral(moduleSpecifier)) continue;
    const moduleName = moduleSpecifier.text;
    const importClause = statement.importClause;
    if (!importClause) continue;

    const isRequestModule = REQUEST_MODULE_PATTERN.test(moduleName);
    const isPageApiClientModule = HTTP_CLIENT_MODULE_PATTERN.test(moduleName);

    // 默认导入：import pageApiClient from '@free-code/utils/pageApiRequest'
    if (importClause.name && isPageApiClientModule) {
      httpClientNames.add(importClause.name.text);
    }
    // 具名导入：import { get, post } from './request' / import { pageApiClient } from '@free-code/utils'
    const namedBindings = importClause.namedBindings;
    if (namedBindings && ts.isNamedImports(namedBindings)) {
      for (const element of namedBindings.elements) {
        const importedName = element.propertyName ? element.propertyName.text : element.name.text;
        const localName = element.name.text;
        if (isRequestModule && HELPER_METHODS.has(importedName)) {
          helperMethods.set(localName, HELPER_METHODS.get(importedName));
        }
        if (isPageApiClientModule && importedName === 'pageApiClient') {
          httpClientNames.add(localName);
        }
      }
    }
  }
  return { helperMethods, httpClientNames };
}

/** 取出调用点所在函数名（用于报告定位），拿不到就回落到文件级说明 */
function nameOfEnclosingFunction(node) {
  if (ts.isFunctionDeclaration(node) && node.name) return node.name.text;
  if (ts.isMethodDeclaration(node) && node.name) return node.name.getText();
  if (ts.isGetAccessorDeclaration(node) && node.name) return `get ${node.name.getText()}`;
  if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)) {
    const initializer = node.initializer;
    if (initializer && (ts.isArrowFunction(initializer) || ts.isFunctionExpression(initializer))) {
      return node.name.text;
    }
  }
  if (ts.isPropertyAssignment(node) && !ts.isComputedPropertyName(node.name)) {
    const initializer = node.initializer;
    if (initializer && (ts.isArrowFunction(initializer) || ts.isFunctionExpression(initializer))) {
      return node.name.getText();
    }
  }
  return '';
}

/**
 * 抽出一个文件里的所有 HTTP 调用点。
 * 返回 { static: [...], dynamic: [...] }：静态的有字面量路径可参与比对，动态的只能报告。
 */
function extractCallSites(filePath, relativePath) {
  // 各 app 的 src/api/request.ts 是信封辅助函数**本身**：它签名的 url 是入参，
  // 不是调用点。不排除的话会稳定产出 6 条假「动态调用点」，把真问题淹掉。
  if (/\/api\/request\.ts$/.test(relativePath)) return { static: [], dynamic: [] };

  const sourceText = readFileSync(filePath, 'utf8');
  const scriptKind = filePath.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sourceFile = ts.createSourceFile(filePath, sourceText, ts.ScriptTarget.Latest, true, scriptKind);
  const { helperMethods, httpClientNames } = readImports(sourceFile);

  if (helperMethods.size === 0 && httpClientNames.size === 0) return { static: [], dynamic: [] };

  const staticSites = [];
  const dynamicSites = [];

  const visit = (node, enclosingFunction) => {
    // 最近的有名祖先就是这次调用的归属函数；拿不到就沿用外层的
    const contextForChildren = nameOfEnclosingFunction(node) || enclosingFunction;

    if (ts.isCallExpression(node)) {
      const callee = node.expression;
      let method = null;
      let isDynamicClient = false;

      if (ts.isIdentifier(callee) && helperMethods.has(callee.text)) {
        method = helperMethods.get(callee.text);
      } else if (ts.isPropertyAccessExpression(callee) && ts.isIdentifier(callee.expression)) {
        const receiverName = callee.expression.text;
        const memberName = callee.name.text;
        if (httpClientNames.has(receiverName)) {
          if (memberName === 'request') isDynamicClient = true;
          else if (HTTP_CLIENT_METHODS.has(memberName)) method = HTTP_CLIENT_METHODS.get(memberName);
        }
      }

      if (method || isDynamicClient) {
        const firstArg = node.arguments[0];
        const lineNumber = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;
        const literalPath = readLiteralPath(firstArg);
        const record = {
          file: relativePath,
          line: lineNumber,
          functionName: contextForChildren,
          method,
          path: literalPath,
          raw: firstArg ? firstArg.getText(sourceFile) : '(无参数)',
        };
        if (isDynamicClient || literalPath === null) {
          record.reason = isDynamicClient ? 'pageApiClient.request —— 请求配置在运行时拼装' : '路径不是字面量';
          dynamicSites.push(record);
        } else {
          staticSites.push(record);
        }
      }
    }

    ts.forEachChild(node, (child) => visit(child, contextForChildren));
  };

  visit(sourceFile, '');
  return { static: staticSites, dynamic: dynamicSites };
}

/** 只认字符串字面量与无插值模板串；其余（模板插值/变量）一律返回 null 表示动态 */
function readLiteralPath(node) {
  if (!node) return null;
  if (ts.isStringLiteral(node)) return normalizePath(node.text);
  if (ts.isNoSubstitutionTemplateLiteral(node)) return normalizePath(node.text);
  return null;
}

function normalizePath(rawPath) {
  let normalized = rawPath.split('?')[0].split('#')[0].trim();
  if (!normalized.startsWith('/')) normalized = `/${normalized}`;
  if (normalized.length > 1 && normalized.endsWith('/')) normalized = normalized.slice(0, -1);
  return normalized;
}

/** 规格里的路径形如 /api/users/list，前端 baseURL 是 /api，所以调的是 /users/list —— 补齐前缀再比 */
function toSpecPath(clientPath) {
  return clientPath.startsWith('/api/') || clientPath === '/api' ? clientPath : `/api${clientPath}`;
}

// ───────────────────────────── 白名单 ─────────────────────────────

function readAllowlist() {
  if (!existsSync(ALLOWLIST_PATH)) return { specUnusedByClient: [], dynamicCallSites: [] };
  const allowlist = readJson(ALLOWLIST_PATH);
  // 每条必须有 reason 和 since —— 防止「一报了之」把真实问题永久掩埋
  for (const [bucketName, entries] of Object.entries(allowlist)) {
    if (bucketName.startsWith('_')) continue; // `_` 前缀是给文档留的注释键，不参与校验
    if (!Array.isArray(entries)) throw new HardError(`allowlist.${bucketName} 必须是数组`);
    entries.forEach((entry, index) => {
      if (!entry.match) throw new HardError(`allowlist.${bucketName}[${index}] 缺 match`);
      if (!entry.reason) throw new HardError(`allowlist.${bucketName}[${index}] 缺 reason（"为什么这个差异可以接受"）`);
      if (!entry.since)
        throw new HardError(`allowlist.${bucketName}[${index}] 缺 since（何时确认的，格式 YYYY-MM-DD）`);
    });
  }
  return allowlist;
}

function isAllowed(allowlist, bucketName, candidate) {
  const entries = allowlist[bucketName] || [];
  return entries.some((entry) => candidate.startsWith(entry.match) || candidate === entry.match);
}

// ───────────────────────────── 审计 ─────────────────────────────

function runAudit(spec, options) {
  const specIndex = buildSpecIndex(spec);
  const allowlist = readAllowlist();

  const staticSites = [];
  const dynamicSites = [];
  for (const scanRoot of SCAN_ROOTS) {
    for (const filePath of collectSourceFiles(join(REPO_ROOT, scanRoot))) {
      const relativePath = filePath
        .slice(REPO_ROOT.length + 1)
        .split('\\')
        .join('/');
      const extracted = extractCallSites(filePath, relativePath);
      staticSites.push(...extracted.static);
      dynamicSites.push(...extracted.dynamic);
    }
  }

  // 扫描根之外是否还有直连 pageApiClient 的文件 —— 防工具随代码增长而失真
  const escapedSites = [];
  for (const scanRoot of ['apps', 'packages']) {
    for (const filePath of collectSourceFiles(join(REPO_ROOT, scanRoot))) {
      const relativePath = filePath
        .slice(REPO_ROOT.length + 1)
        .split('\\')
        .join('/');
      if (SCAN_ROOTS.some((root) => relativePath.startsWith(`${root}/`))) continue;
      if (/\/api\/request\.ts$/.test(relativePath)) continue; // 包装函数自身，本来就用 pageApiClient
      const extracted = extractCallSites(filePath, relativePath);
      escapedSites.push(...extracted.static, ...extracted.dynamic);
    }
  }

  // 双向比对
  const clientMissingInSpec = [];
  for (const site of staticSites) {
    const specPath = toSpecPath(site.path);
    const key = `${site.method} ${specPath}`;
    if (!specIndex.has(key)) clientMissingInSpec.push({ ...site, specPath });
  }

  const calledKeys = new Set(staticSites.map((site) => `${site.method} ${toSpecPath(site.path)}`));
  const specUnusedByClient = [];
  for (const [key] of specIndex) {
    if (!calledKeys.has(key)) specUnusedByClient.push(key);
  }

  const findings = {
    clientMissingInSpec: clientMissingInSpec.filter(
      (site) => !isAllowed(allowlist, 'clientMissingInSpec', `${site.method} ${site.specPath}`),
    ),
    specUnusedByClient: specUnusedByClient.filter((key) => !isAllowed(allowlist, 'specUnusedByClient', key)),
    dynamicCallSites: dynamicSites.filter(
      (site) => !isAllowed(allowlist, 'dynamicCallSites', `${site.file}:${site.line}`),
    ),
    escapedCallSites: escapedSites,
  };

  const hasFindings =
    findings.clientMissingInSpec.length > 0 ||
    findings.specUnusedByClient.length > 0 ||
    findings.dynamicCallSites.length > 0 ||
    findings.escapedCallSites.length > 0;

  const report = {
    specSource: options.specSource,
    specOperationCount: specIndex.size,
    clientCallSiteCount: staticSites.length,
    callSiteHits: staticSites.length - clientMissingInSpec.length,
    findings,
    allowlisted: {
      specUnusedByClient: specUnusedByClient.length - findings.specUnusedByClient.length,
      dynamicCallSites: dynamicSites.length - findings.dynamicCallSites.length,
      clientMissingInSpec: clientMissingInSpec.length - findings.clientMissingInSpec.length,
    },
    hasFindings,
  };
  return report;
}

// ───────────────────────────── 输出 ─────────────────────────────

function printAuditHuman(report) {
  const lines = [];
  lines.push('接口契约审计：前端调用点 vs OpenAPI 规格');
  lines.push(`规格来源：${report.specSource}`);
  lines.push(
    `规格 ${report.specOperationCount} 个接口 / 前端 ${report.clientCallSiteCount} 个静态调用点，命中 ${report.callSiteHits}/${report.clientCallSiteCount}`,
  );
  lines.push('');

  const section = (icon, title, count) => {
    lines.push(`${icon} ${title}（${count}）`);
  };

  section('✗', '前端在调规格里不存在的接口', report.findings.clientMissingInSpec.length);
  for (const site of report.findings.clientMissingInSpec) {
    lines.push(`    ${site.method} ${site.specPath}`);
    lines.push(`        ${site.file}:${site.line}  ${site.functionName || '(文件级)'}`);
  }
  if (report.findings.clientMissingInSpec.length === 0) lines.push('    （无）');
  lines.push('');

  section('○', '规格里有、前端没用的接口', report.findings.specUnusedByClient.length);
  for (const key of report.findings.specUnusedByClient) lines.push(`    ${key}`);
  if (report.findings.specUnusedByClient.length === 0) lines.push('    （无）');
  lines.push('');

  section('⚠', '动态拼接的调用点（已排除出比对）', report.findings.dynamicCallSites.length);
  for (const site of report.findings.dynamicCallSites) {
    lines.push(`    ${site.file}:${site.line}  ${site.functionName || '(文件级)'}  ← ${site.reason}`);
  }
  if (report.findings.dynamicCallSites.length === 0) lines.push('    （无）');
  lines.push('');

  section('⚠', '扫描根之外的调用点（工具可能已失真）', report.findings.escapedCallSites.length);
  for (const site of report.findings.escapedCallSites) {
    lines.push(`    ${site.file}:${site.line}  ${site.method || '(动态)'} ${site.path || site.raw}`);
  }
  if (report.findings.escapedCallSites.length === 0) lines.push('    （无）');
  lines.push('');

  const allowlistedTotal =
    report.allowlisted.clientMissingInSpec +
    report.allowlisted.specUnusedByClient +
    report.allowlisted.dynamicCallSites;
  lines.push(`白名单已抑制 ${allowlistedTotal} 条（详见 allowlist.json）`);
  lines.push(report.hasFindings ? '结论：有未处理发现。' : '结论：无未处理发现。');
  return lines.join('\n');
}

function printAuditCheck(report) {
  const lines = [];
  const count =
    report.findings.clientMissingInSpec.length +
    report.findings.specUnusedByClient.length +
    report.findings.dynamicCallSites.length +
    report.findings.escapedCallSites.length;
  lines.push(
    `[api-spec-sync] 规格 ${report.specOperationCount} 接口 / 前端 ${report.clientCallSiteCount} 调用点 / 命中 ${report.callSiteHits}`,
  );
  for (const site of report.findings.clientMissingInSpec) {
    lines.push(`  MISSING  ${site.method} ${site.specPath}  ${site.file}:${site.line} ${site.functionName}`);
  }
  for (const key of report.findings.specUnusedByClient) lines.push(`  UNUSED   ${key}`);
  for (const site of report.findings.dynamicCallSites) {
    lines.push(`  DYNAMIC  ${site.file}:${site.line} ${site.functionName}`);
  }
  for (const site of report.findings.escapedCallSites) {
    lines.push(`  ESCAPED  ${site.file}:${site.line} ${site.method || ''} ${site.path || site.raw}`);
  }
  lines.push(`[api-spec-sync] ${count === 0 ? 'OK' : `${count} 条未处理发现`}`);
  return lines.join('\n');
}

/**
 * 把 schema 描述渲染成对齐的字段表。
 * 数组会**下钻一层**展开元素对象的字段 —— 只写 `ModuleVO[]` 而不说元素里有什么字段，
 * 等于没回答"这个接口返回什么"，而后者才是读这个视图的人要的。
 */
function renderSchemaFields(described, indent, options = {}) {
  const lines = [];
  const target = described.kind === 'array' ? described.arrayOf : described;
  const arraySuffix = described.kind === 'array' ? '[]' : '';
  if (!target || !target.fields || target.fields.length === 0) {
    const label = (target && (target.name || target.kind)) || 'unknown';
    lines.push(`${indent}${label}${arraySuffix}`);
    return lines;
  }
  lines.push(`${indent}${target.name || 'object'}${arraySuffix}`);
  if (options.withRequired) {
    lines.push(`${indent}  字段              类型        必填  说明`);
    for (const field of target.fields) {
      lines.push(
        `${indent}  ${field.name.padEnd(18)}${field.type.padEnd(12)}${(field.required ? '是' : '否').padEnd(6)}${field.description}`,
      );
    }
  } else {
    lines.push(`${indent}  字段              类型        说明`);
    for (const field of target.fields) {
      lines.push(`${indent}  ${field.name.padEnd(18)}${field.type.padEnd(12)}${field.description}`);
      lines.push(...renderNestedField(options, field, indent));
    }
  }
  return lines;
}

/**
 * 响应里最常见的形状是分页信封 `{ list, total }` —— 只写 `list: array` 等于没说，
 * 读的人要的是「list 里面是什么」。所以对数组元素与非空对象字段**下钻一层**展开。
 * 只钻一层：更深的结构（元素里的对象字段）应改用它的类型名按需再查，避免一次刷屏。
 */
function renderNestedField(options, field, indent) {
  const spec = options.spec;
  if (!spec || !field.raw) return [];
  const described = describeSchema(spec, field.raw);
  const target = described.kind === 'array' ? described.arrayOf : described;
  if (!target || !target.name || !target.fields || target.fields.length === 0 || target.cyclic) return [];
  const nestedIndent = `${indent}    `;
  const lines = [`${nestedIndent}└ ${target.name}${described.kind === 'array' ? '[]' : ''}`];
  for (const nestedField of target.fields) {
    lines.push(
      `${nestedIndent}  ${nestedField.name.padEnd(16)}${nestedField.type.padEnd(12)}${nestedField.description}`,
    );
  }
  return lines;
}

function printOperationDetail(spec, operation, callSites) {
  const lines = [];
  lines.push(`${operation.method} ${operation.path}`);
  const tagText = operation.tags.join(' / ');
  lines.push(
    `  ${tagText ? `[${tagText}] ` : ''}${operation.summary}${operation.isPublic ? '  （公开，免鉴权）' : ''}`,
  );
  if (operation.operationId) lines.push(`  operationId: ${operation.operationId}`);
  if (operation.description) lines.push(`  说明: ${operation.description}`);
  lines.push('');

  if (operation.parameters.length) {
    lines.push('  入参:');
    lines.push('    名称            位置      类型        必填  说明');
    for (const parameter of operation.parameters) {
      const schema = resolveRef(spec, parameter.schema) || {};
      lines.push(
        `    ${(parameter.name || '').padEnd(15)}${(parameter.in || '').padEnd(10)}${(schema.type || '').padEnd(12)}` +
          `${(parameter.required ? '是' : '否').padEnd(6)}${parameter.description || ''}`,
      );
    }
    lines.push('');
  }

  if (operation.requestBodySchema) {
    lines.push(`  请求体${operation.requestBodyRequired ? '（必填）' : ''}:`);
    lines.push(
      ...renderSchemaFields(describeSchema(spec, operation.requestBodySchema), '    ', { withRequired: true }),
    );
    lines.push('');
  } else {
    lines.push('  请求体: 无');
    lines.push('');
  }

  lines.push(`  响应 data${operation.responseDataUnwrapped ? '（已剥掉 { code, data, message } 信封）' : ''}:`);
  lines.push(...renderSchemaFields(describeSchema(spec, operation.responseDataSchema), '    ', { spec }));
  lines.push('');

  lines.push(`  前端调用方（${callSites.length}）:`);
  if (callSites.length === 0) lines.push('    （无 —— 规格里有，但没人调）');
  for (const site of callSites) lines.push(`    ${site.file}:${site.line}  ${site.functionName || '(文件级)'}`);
  return lines.join('\n');
}

function printMarkdown(spec, operations) {
  const lines = ['# Free-Code 低代码平台 API', ''];
  lines.push(`> 由后端 \`/v3/api-docs\` 实时合并导出，共 ${operations.length} 个接口。`);
  lines.push('> 所有请求经网关 `http://localhost:8080`，路径已含 `/api` 前缀。');
  lines.push('> **业务失败也返回 HTTP 200，必须判断响应体的 `code`，不要看 HTTP 状态码。**');
  lines.push('');

  const byTag = new Map();
  for (const operation of operations) {
    const tagName = operation.tags[0] || '未分组';
    if (!byTag.has(tagName)) byTag.set(tagName, []);
    byTag.get(tagName).push(operation);
  }

  const renderSchemaTable = (schemaNode, indent) => {
    const described = describeSchema(spec, schemaNode);
    if (described.kind === 'array') {
      lines.push(`${indent}${described.arrayOf?.name || described.arrayOf?.kind || 'unknown'}[]`);
      return;
    }
    if (!described.fields.length) {
      lines.push(`${indent}${described.name || described.kind}`);
      return;
    }
    lines.push(`${indent}${described.name || 'object'}`);
    lines.push('');
    lines.push(`${indent}| 字段 | 类型 | 必填 | 说明 |`);
    lines.push(`${indent}| --- | --- | --- | --- |`);
    for (const field of described.fields) {
      lines.push(
        `${indent}| \`${field.name}\` | ${field.type}${field.format ? `(${field.format})` : ''} | ${field.required ? '是' : '否'} | ${field.description} |`,
      );
    }
  };

  for (const [tagName, tagOperations] of byTag) {
    lines.push(`## ${tagName}`, '');
    for (const operation of tagOperations) {
      lines.push(`### ${operation.summary || operation.operationId}`, '');
      lines.push(`\`${operation.method} ${operation.path}\`${operation.isPublic ? '  —— 公开，免鉴权' : ''}`, '');
      if (operation.description) lines.push(operation.description, '');
      if (operation.parameters.length) {
        lines.push('**入参**', '');
        lines.push('| 名称 | 位置 | 类型 | 必填 | 说明 |');
        lines.push('| --- | --- | --- | --- | --- |');
        for (const parameter of operation.parameters) {
          const schema = resolveRef(spec, parameter.schema) || {};
          lines.push(
            `| \`${parameter.name}\` | ${parameter.in} | ${schema.type || ''} | ${parameter.required ? '是' : '否'} | ${parameter.description || ''} |`,
          );
        }
        lines.push('');
      }
      if (operation.requestBodySchema) {
        lines.push(`**请求体**${operation.requestBodyRequired ? '（必填）' : ''}`, '');
        renderSchemaTable(operation.requestBodySchema, '');
        lines.push('');
      }
      lines.push('**响应 `data`**', '');
      renderSchemaTable(operation.responseDataSchema, '');
      lines.push('');
      lines.push('---', '');
    }
  }
  return lines.join('\n');
}

function printHelp() {
  return [
    '接口契约审计：把前端实际调用的接口与后端 OpenAPI 规格做双向比对。只报告，不改代码。',
    '',
    '规格每次运行都实时从后端 /v3/api-docs 拉取（两个服务就地合并），本地不留快照。',
    '换后端地址：API_SPEC_SERVICES=http://host:8081/v3/api-docs,http://host:8082/v3/api-docs',
    '',
    '用法：',
    '  node .claude/skills/api-spec-sync/scripts/sync-api-spec.mjs              审计（人读格式）',
    '  ... --check                                                            审计（CI 精简格式）',
    '  ... --json                                                             审计（JSON）',
    '  ... --path <关键词>                                                    看某个接口的完整契约 + 调用方',
    '  ... --markdown                                                         规格转 Markdown 到 stdout',
    '',
    '退出码：0 = 无未白名单化的发现；1 = 有发现；2 = 硬错误（含拉不到规格）。',
    '详细说明见同目录 SKILL.md。',
  ].join('\n');
}

// ───────────────────────────── 主流程 ─────────────────────────────

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.mode === 'help') {
    console.log(printHelp());
    return 0;
  }

  // 规格来源：只有一种 —— 实时拉取。拉不到就硬失败，不做兜底（见 loadRemoteSpecs 注释）。
  const spec = await loadRemoteSpecs();
  const specSource = `后端实时规格 ${REMOTE_SERVICES.map((service) => `${service.label} ${service.url}`).join(' + ')}`;

  if (options.mode === 'markdown') {
    const specIndex = buildSpecIndex(spec);
    const operations = [...specIndex.values()];
    const filtered = options.pathKeyword
      ? operations.filter((operation) => operation.path.includes(options.pathKeyword))
      : operations;
    console.log(printMarkdown(spec, filtered));
    return 0;
  }

  if (options.mode === 'path') {
    // 详情视图不需要跑整个审计，只要「这个接口的调用方」——单独收集，避免重复却无关的工作
    const specIndex = buildSpecIndex(spec);
    const callSitesByKey = new Map();
    for (const scanRoot of SCAN_ROOTS) {
      for (const filePath of collectSourceFiles(join(REPO_ROOT, scanRoot))) {
        const relativePath = filePath
          .slice(REPO_ROOT.length + 1)
          .split('\\')
          .join('/');
        for (const site of extractCallSites(filePath, relativePath).static) {
          const key = `${site.method} ${toSpecPath(site.path)}`;
          if (!callSitesByKey.has(key)) callSitesByKey.set(key, []);
          callSitesByKey.get(key).push(site);
        }
      }
    }
    const matched = [...specIndex.values()].filter((operation) => operation.path.includes(options.pathKeyword));
    if (matched.length === 0) {
      console.log(`没有路径匹配「${options.pathKeyword}」。`);
      return 0;
    }
    console.log(
      matched
        .map((operation) => printOperationDetail(spec, operation, callSitesByKey.get(operation.key) || []))
        .join('\n\n'),
    );
    return 0;
  }

  const report = runAudit(spec, { ...options, specSource });
  if (options.format === 'json') console.log(JSON.stringify(report, null, 2));
  else if (options.format === 'check') console.log(printAuditCheck(report));
  else console.log(printAuditHuman(report));

  return report.hasFindings ? 1 : 0;
}

main()
  .then((exitCode) => {
    process.exitCode = exitCode;
  })
  .catch((error) => {
    if (error instanceof HardError) {
      console.error(`✗ ${error.message}`);
    } else {
      console.error('✗ 未预期的错误：');
      console.error(error);
    }
    process.exitCode = 2;
  });
