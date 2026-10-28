/**
 * AI 页面结构归一化的离线校验：三种 schema 形状 + 校验错误 + diff + 出站脱敏。
 *
 * 运行：pnpm --filter editor exec node scripts/verify-ai-schema.mjs
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// plugin-vue-jsx 是 @internal/vite-config 的依赖，editor 自己没装；从它的位置解析
const internalRequire = createRequire(path.resolve(root, '../../packages/internal/vite-config/package.json'));
const vueJsx = internalRequire('@vitejs/plugin-vue-jsx').default;

const server = await createServer({
  root,
  configFile: false,
  plugins: [vueJsx()],
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
  resolve: {
    alias: { '@': path.resolve(root, 'src') },
  },
  ssr: { noExternal: [/@free-code\//] },
});

const { prepareAiPageSchema, buildAiPageContextSchema } = await server.ssrLoadModule('/src/ai/pageSchema.ts');

const titleConfig = (text) => ({
  props: { text },
  style: {},
  scopeCss: '',
  scopeStyle: {},
  events: [],
  api: { apiId: null, sourceField: '' },
  source: '',
});

const context = {
  pageId: 'p1',
  pageName: '测试页面',
  currentElements: [{ id: 't1', type: 'Title', name: '标题', elements: [] }],
  currentElementsMap: {
    t1: { id: 't1', type: 'Title', name: '标题', config: titleConfig('旧标题'), methods: [], api: {} },
  },
  currentApis: {
    api1: { id: 'api1', name: '旧接口', sourceType: 'api', autoLoad: false, url: '/old', method: 'GET' },
  },
};

const tests = [];
const test = (name, run) => tests.push({ name, run });

// ---------------------------------------------------------------------------

test('仓库原生形状：轻量树 + 扁平表', () => {
  const raw = {
    pageId: 'p1',
    pageName: '测试页面',
    elements: [
      {
        id: 'root',
        type: 'Div',
        name: '容器',
        elements: [{ id: 't1', type: 'Title', name: '标题', elements: [] }],
      },
    ],
    elementsMap: {
      root: { id: 'root', type: 'Div', name: '容器', config: { props: {} } },
      t1: { id: 't1', type: 'Title', name: '标题', config: titleConfig('新标题') },
    },
    apis: {},
  };
  const result = prepareAiPageSchema(raw, context);
  assert.equal(result.schema.elements.length, 1);
  assert.equal(result.schema.elements[0].elements[0].id, 't1');
  assert.equal(result.schema.elementsMap.t1.parentId, 'root');
  assert.equal(result.schema.elementsMap.root.parentId, undefined);
  assert.equal(result.validation.diff.added, 1);
  assert.equal(result.validation.diff.modified, 1);
});

test('文档形状：elementsMap 用 children 引用子元素', () => {
  const raw = {
    elements: [{ id: 'root' }],
    elementsMap: {
      root: { id: 'root', type: 'Div', children: ['c1'] },
      c1: { id: 'c1', type: 'Text', config: { props: { text: 'hi' } } },
    },
  };
  const result = prepareAiPageSchema(raw, context);
  assert.equal(result.validation.ok, true, JSON.stringify(result.validation.errors));
  assert.equal(result.schema.elements[0].elements[0].id, 'c1');
  assert.equal(result.schema.elementsMap.c1.parentId, 'root');
});

test('完整嵌套组件：树节点自带 config', () => {
  const raw = {
    elements: [
      {
        id: 'root',
        type: 'Div',
        name: '容器',
        config: { props: {} },
        elements: [{ id: 'c1', type: 'Text', name: '文本', config: { props: { text: 'hi' } }, elements: [] }],
      },
    ],
    elementsMap: {},
  };
  const result = prepareAiPageSchema(raw, context);
  assert.equal(result.validation.ok, true, JSON.stringify(result.validation.errors));
  assert.equal(Object.keys(result.schema.elementsMap).length, 2);
  assert.equal(result.schema.elementsMap.c1.config.props.text, 'hi');
});

test('未知组件类型按错误处理', () => {
  const raw = {
    elements: [{ id: 'x', type: 'NotAComponent', elements: [] }],
    elementsMap: { x: { id: 'x', type: 'NotAComponent', config: { props: {} } } },
  };
  const result = prepareAiPageSchema(raw, context);
  assert.equal(result.schema, null);
  assert.ok(result.validation.errors.some((issue) => issue.code === 'unknown_type'));
});

test('环、重复 id、悬空引用都会拦截', () => {
  const cycle = prepareAiPageSchema(
    {
      elements: [{ id: 'a' }],
      elementsMap: {
        a: { id: 'a', type: 'Div', children: ['b'], config: { props: {} } },
        b: { id: 'b', type: 'Div', children: ['a'], config: { props: {} } },
      },
    },
    context,
  );
  assert.equal(cycle.schema, null);
  assert.ok(cycle.validation.errors.some((issue) => issue.code === 'cycle'));

  const duplicate = prepareAiPageSchema(
    {
      elements: [
        {
          id: 'a',
          type: 'Div',
          config: { props: {} },
          elements: [{ id: 'b', type: 'Text', config: { props: { text: '树' } } }],
        },
      ],
      elementsMap: { b: { id: 'b', type: 'Text', config: { props: { text: '表' } } } },
    },
    context,
  );
  assert.equal(duplicate.schema, null);
  assert.ok(duplicate.validation.errors.some((issue) => issue.code === 'duplicate_id'));

  const missingRef = prepareAiPageSchema(
    {
      elements: [{ id: 'a' }],
      elementsMap: { a: { id: 'a', type: 'Div', children: ['ghost'], config: { props: {} } } },
    },
    context,
  );
  assert.equal(missingRef.schema, null);
  assert.ok(missingRef.validation.errors.some((issue) => issue.code === 'missing_ref'));
});

test('缺少 config 用组件默认值补齐并给 warning', () => {
  const raw = {
    elements: [{ id: 'x', type: 'Title', elements: [] }],
    elementsMap: { x: { id: 'x', type: 'Title' } },
  };
  const result = prepareAiPageSchema(raw, context);
  assert.equal(result.validation.ok, true);
  assert.ok(result.validation.warnings.some((issue) => issue.code === 'missing_config'));
  assert.equal(result.schema.elementsMap.x.config.props.text, '标题');
});

test('未声明的插槽并入默认插槽并给 warning', () => {
  const raw = {
    elements: [{ id: 'card', type: 'CardPro', elements: [] }],
    elementsMap: {
      card: {
        id: 'card',
        type: 'CardPro',
        config: { props: {} },
        slots: [{ name: 'sidebar', elements: [{ id: 'c1', type: 'Text', config: { props: {} } }] }],
      },
    },
  };
  const result = prepareAiPageSchema(raw, context);
  assert.equal(result.validation.ok, true);
  assert.equal(result.schema.elements[0].slots, undefined);
  assert.equal(result.schema.elements[0].elements[0].id, 'c1');
  assert.ok(result.validation.warnings.some((issue) => issue.code === 'unknown_slot'));
});

test('接口只增不改不删', () => {
  const raw = {
    elements: [{ id: 't1', type: 'Title', config: titleConfig('旧标题') }],
    elementsMap: { t1: { id: 't1', type: 'Title', config: titleConfig('旧标题') } },
    apis: {
      api1: { id: 'api1', name: '改名', sourceType: 'api', url: '/changed' },
      api2: { id: 'api2', name: '新接口', url: '/new', method: 'GET' },
    },
  };
  const result = prepareAiPageSchema(raw, context);
  assert.deepEqual(Object.keys(result.apisToAdd), ['api2']);
  assert.equal(result.apisToAdd.api2.autoLoad, false);
  assert.ok(result.ignored.some((item) => item.includes('api1') && item.includes('修改')));
});

test('出站投影：脱敏 + 剥离模块字段 + 补 version', () => {
  const projection = buildAiPageContextSchema(
    {
      pageId: 'p1',
      pageName: '测试页面',
      moduleName: '模块',
      preview_img: 'x.png',
      styleSetIds: ['s1'],
      config: {
        props: { theme: 'blue', interceptors: { headers: { Authorization: 'secret' } } },
        style: {},
        scopeCss: '',
        scopeStyle: {},
        events: [],
        api: { sourceType: 'json', id: '', source: { leak: true }, sourceField: '' },
      },
      events: [],
      apis: {
        api1: {
          id: 'api1',
          name: '接口',
          sourceType: 'api',
          autoLoad: true,
          url: '/x',
          method: 'GET',
          headers: { Authorization: 'Bearer secret' },
          requestArgs: { args: { token: 'secret' } },
        },
      },
      variables: [{ name: 'v1', type: 'string', description: '', defaultValue: 'secret' }],
      dicts: [{ dictType: 'd1', dictTypeName: '字典', items: [{ code: 'a', label: 'A' }] }],
      elements: [],
      elementsMap: {
        t1: {
          id: 't1',
          type: 'Title',
          name: '标题',
          config: { ...titleConfig('x'), props: { text: 'x', apiKey: 'secret' } },
          methods: [],
          api: {},
        },
      },
    },
    128 * 1024,
  );
  const schema = projection.schema;
  assert.equal(schema.version, 1);
  assert.equal(schema.moduleName, undefined);
  assert.equal(schema.preview_img, undefined);
  assert.equal(schema.styleSetIds, undefined);
  assert.equal(schema.config.props.interceptors, undefined);
  assert.equal(schema.config.api.source, undefined);
  assert.equal(schema.apis.api1.headers, undefined);
  assert.equal(schema.apis.api1.requestArgs, undefined);
  assert.equal(schema.variables[0].defaultValue, undefined);
  assert.equal(schema.dicts[0].items, undefined);
  assert.equal(schema.elementsMap.t1.config.props.apiKey, '***');
  assert.ok(projection.bytes > 0);
});

// ---------------------------------------------------------------------------

let failed = 0;
try {
  for (const { name, run } of tests) {
    try {
      await run();
      console.log(`ok   ${name}`);
    } catch (error) {
      failed += 1;
      console.error(`FAIL ${name}`);
      console.error(error);
    }
  }
} finally {
  await server.close();
}

if (failed) {
  console.error(`\n${failed}/${tests.length} 个用例失败`);
  process.exitCode = 1;
} else {
  console.log(`\n${tests.length} 个用例全部通过`);
}

// Vite 的模块图会留下 watcher / optimizer 句柄，测试结束后直接退出
process.exit(failed ? 1 : 0);
