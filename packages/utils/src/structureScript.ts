/**
 * 结构脚本执行器。
 *
 * 表格 / 图表的「结构」（columns / grids）可以用一段 JS 按页面变量动态生成。脚本支持两种写法：
 *
 * 1. **表达式**（推荐，最贴近「直接给出结构」的直觉）：
 *    `vars.isPrice > 0 ? [ { field: 'timeAxis', title: '日期' } ] : [ { field: 'cc', title: '持仓电费' } ]`
 * 2. **函数体**（需要 `if / else`、临时变量时）：
 *    `const price = [...]; return vars.isPrice ? price : [];`
 *
 * 运行时用 `new Function('ctx', …)` 包一层执行，两种形式都在 `with (ctx)` 内，所以脚本里可以直接写
 * `vars.isPrice`、`rows[0].time`、`base`（也支持 `ctx.vars.x` 的写法）。求值 / return 的结果就是最终结构。
 *
 * 约束：
 * - 只产出结构，不负责取数（系列的数据仍由组件按 dataField/field 填充）；
 * - 必须是同步的，结果必须是数组，否则视为失败，由调用方回落到可视化配置；
 * - **不是沙箱**：脚本以页面权限执行，只对可信配置者开放（见 docs/structure-script.md）。
 */

export interface StructureScriptContext {
  /** 页面变量当前值（响应式对象，脚本读它即建立依赖，变量一变就会重算） */
  vars: Record<string, any>;
  /** 表达式上下文里的 apis：{ [apiId]: { data, loading, error, rawData } } */
  apis: Record<string, any>;
  /** 组件 props.data（api / 字典注入后的原始返回体） */
  data: unknown;
  /** 按 dataField 解析出的数据行；取不到时为 undefined */
  rows: any[] | undefined;
  /** 可视化配置的结构快照（columns / grids），脚本可基于它派生 */
  base: any[];
  /** 解析后的其余 props（建议只读） */
  props: Record<string, any>;
}

export interface StructureScriptResult {
  /** 合法时是脚本返回的数组 */
  value?: any[];
  /** 编译 / 运行 / 返回值非数组 */
  error?: Error;
}

type ScriptRunner = (context: StructureScriptContext) => unknown;

/**
 * 同一份源码会同时尝试「表达式」与「函数体」两种包装：
 * - `expression`：`return ( 源码 );` —— 直接写三元 / 数组字面量即可，不需要 return；
 * - `statements`：原样作为函数体 —— 需要 `return` / `if…else` 时用。
 * 两者都编译失败才算语法错误（`error`）。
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

/**
 * 编译脚本（带缓存）。编译失败不抛错，交给调用方统一走「回落可视化配置」的分支。
 */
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
 * 执行脚本并校验返回值。表达式形式优先，结果不是数组时再按函数体执行一次。
 * 任何异常（语法 / 运行 / 返回非数组）都转成 `{ error }`，绝不向渲染链抛错 ——
 * 结构脚本写坏时页面要能继续用可视化配置渲染。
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
