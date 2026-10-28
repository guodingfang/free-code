/**
 * 结构脚本执行器：表格/图表的 columns / grids 可用一段 JS 按页面变量动态生成。
 * 支持表达式（直接给数组/三元）与函数体（需 return / if…else）两种写法，均在 `with (ctx)` 内执行。
 * 约束：只产出结构、必须同步、结果必须是数组，否则由调用方回落到可视化配置。
 * **不是沙箱**：以页面权限执行，只对可信配置者开放（见 docs/structure-script.md）。
 */

export interface StructureScriptContext {
  /** 页面变量当前值（响应式，读取即建立依赖） */
  vars: Record<string, any>;
  /** { [apiId]: { data, loading, error, rawData } } */
  apis: Record<string, any>;
  /** 组件 props.data（api / 字典注入后的原始返回体） */
  data: unknown;
  /** 按 dataField 解析出的数据行；取不到时为 undefined */
  rows: any[] | undefined;
  /** 可视化配置的结构快照，脚本可基于它派生 */
  base: any[];
  /** 解析后的其余 props（建议只读） */
  props: Record<string, any>;
}

export interface StructureScriptResult {
  value?: any[];
  error?: Error;
}

type ScriptRunner = (context: StructureScriptContext) => unknown;

/**
 * 同一份源码同时尝试「表达式」与「函数体」两种包装；两者都编译失败才算语法错误（`error`）。
 */
export interface CompiledStructureScript {
  expression?: ScriptRunner;
  statements?: ScriptRunner;
  error?: Error;
}

/** 编译缓存上限：同一份源码在响应式重算里只编译一次，旧条目按插入顺序淘汰 */
const COMPILE_CACHE_LIMIT = 50;
const compileCache = new Map<string, CompiledStructureScript>();

const toError = (error: unknown): Error => (error instanceof Error ? error : new Error(String(error)));

/** 给「返回值不是数组」的错误补一句实际类型，便于在编辑器里定位 */
const describeValue = (value: unknown): string => {
  if (value === null) return 'null';
  if (value === undefined) return 'undefined';
  if (Array.isArray(value)) return 'array';
  if (typeof value === 'object') {
    return (value as { constructor?: { name?: string } })?.constructor?.name || 'object';
  }
  return typeof value;
};

/** 编译脚本（带缓存）；编译失败不抛错，交给调用方回落可视化配置。 */
export function compileStructureScript(source: string): CompiledStructureScript {
  const code = String(source ?? '');
  const cached = compileCache.get(code);
  if (cached) return cached;

  const compiled: CompiledStructureScript = {};

  // 表达式形式：去掉结尾分号后再包进括号（`x ? a : b;` 直接塞进 return(...) 会变成语法错误）
  const expressionCode = code.replace(/;\s*$/, '');
  try {
    // `with` 让脚本直接写 vars / rows / base；new Function 的函数体默认非严格模式，with 合法
    compiled.expression = new Function('ctx', `with (ctx) {\nreturn (\n${expressionCode}\n);\n}`) as ScriptRunner;
  } catch {
    // 表达式编译失败很常见（写了 return / if / const），不是错误，继续尝试函数体形式
  }

  try {
    compiled.statements = new Function('ctx', `with (ctx) {\n${code}\n}`) as ScriptRunner;
  } catch (error) {
    // 两种形式都编译不了才是真正的语法错误；函数体的报错信息更贴近源码
    if (!compiled.expression) compiled.error = toError(error);
  }

  if (compileCache.size >= COMPILE_CACHE_LIMIT) {
    const oldestKey = compileCache.keys().next().value;
    if (oldestKey !== undefined) compileCache.delete(oldestKey);
  }
  compileCache.set(code, compiled);
  return compiled;
}

/**
 * 执行脚本并校验返回值；任何异常都转成 `{ error }`，绝不向渲染链抛错，写坏时页面仍能用可视化配置渲染。
 */
export function runStructureScript(source: string, context: StructureScriptContext): StructureScriptResult {
  const compiled = compileStructureScript(source);
  const runners = [compiled.expression, compiled.statements].filter((run): run is ScriptRunner => Boolean(run));
  if (!runners.length) return { error: compiled.error || new Error('脚本编译失败') };

  const errors: Error[] = [];
  let lastValue: unknown;
  let hasValue = false;

  for (const run of runners) {
    try {
      const value = run(context);
      if (Array.isArray(value)) return { value };
      lastValue = value;
      hasValue = true;
    } catch (error) {
      errors.push(toError(error));
    }
  }

  // 有真实运行异常时优先报它（后执行的函数体形式报错更贴近源码）；否则报返回类型问题
  if (errors.length) return { error: errors[errors.length - 1] };
  if (hasValue) return { error: new Error(`脚本需要返回数组，实际返回 ${describeValue(lastValue)}`) };
  return { error: compiled.error || new Error('脚本需要返回数组') };
}

/** 清空编译缓存（测试 / 调试用；正常运行不需要） */
export function clearStructureScriptCache(): void {
  compileCache.clear();
}
