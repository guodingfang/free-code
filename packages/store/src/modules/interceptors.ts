import type { AfterRequestRule, BeforeRequestRule, EnvValueMap, RequestInterceptors } from '@free-code/types';
import type { ApiResultMapping } from '@free-code/utils';
import { evaluateCondition, resolveExpressions } from '@free-code/utils';
import { get, set as lodashSet } from 'lodash-es';

/**
 * 请求拦截器运行时（纯逻辑，无 Pinia/Vue 依赖）
 *
 * 规则 value 存 raw JSON：字符串含 {{ }} 时经 resolveExpressions 求值（整串可返回任意类型），
 * 其余按常量直通；when 为条件（含 {{ }} 或裸表达式均可由安全引擎解析，空串恒真）。
 * 分环境取值：valueByEnv[当前 env] 存在时优先于 value（fail 覆盖 message），未配置回落主值。
 * 表达式 context 由调用方构造（标准 { apis, vars, sessionStorage, localStorage }，
 * 可追加 env / data / raw / row / index）—— 见 data.ts 的 buildExpressionContext / buildRuleContext。
 */

/** 已组好的请求（before 仅加工 headers/params/timeout/data；url/baseURL/method/apiResult 只读不动） */
export interface PendingRequest {
  url: string;
  baseURL?: string;
  method: string;
  headers: Record<string, string>;
  params: Record<string, any>;
  timeout?: number;
  data?: any;
  /**
   * 该接口配置的响应包络映射，原样透传给 `@free-code/utils` 的 pageApiClient：
   * 成功码校验与失败提示在它的响应拦截器里做（见 `packages/utils/src/pageApiRequest.ts`）。
   * 拦截器规则不加工它 —— 改包络形状是接口配置的事，不是请求规则的事。
   */
  apiResult?: ApiResultMapping;
  /**
   * 失败时不弹全局提示（只抛错），由数据引擎在请求发起时决定。
   *
   * 目前只有运行时自检在置位：自检把失败原文收进报告，全局提示既重复又会刷屏。
   * 拦截器规则不加工它，理由同 `apiResult` —— 这是「这次请求怎么报错」的运行时标记，
   * 不是接口配置。
   */
  silentError?: boolean;
}

/** 前置短路结果 */
export interface InterceptShort {
  kind: 'mock' | 'fail';
  /** mock：直接作为成功 data（不发请求） */
  data?: any;
  /** fail：错误信息（走失败路径；加载报错，不回退 mock） */
  message?: string;
}

/** 仅取启用规则（enabled !== false） */
export function activeRules<T extends { enabled?: boolean }>(rules?: T[]): T[] {
  return (rules || []).filter((rule) => rule.enabled !== false);
}

function resolveValue(value: unknown, context: Record<string, any>): any {
  if (typeof value === 'string' && value.includes('{{')) return resolveExpressions(value, context);
  return value;
}

/**
 * 取按环境覆盖的载荷：命中当前 env 且该键存在（值不为 undefined）时用槽位，否则回落 base。
 *
 * ⚠️ 不能用 `map[env] || base`：`0` / `false` / `''` / `null` 都是合法的显式覆盖值。
 * 只对命中的槽位求值 —— 其他环境里的表达式不会被读取，写错也不会影响当前环境。
 */
function pickEnvPayload(base: unknown, valueByEnv: EnvValueMap | undefined, env: unknown): unknown {
  if (typeof env === 'string' && env && valueByEnv && typeof valueByEnv === 'object' && !Array.isArray(valueByEnv)) {
    const map = valueByEnv as Record<string, unknown>;
    if (Object.prototype.hasOwnProperty.call(map, env) && map[env] !== undefined) return map[env];
  }
  return base;
}

function passWhen(when: string | undefined, context: Record<string, any>): boolean {
  if (!when || !when.trim()) return true;
  try {
    // 口径与编辑器侧的合法性校验共用 evaluateCondition（含 {{ }} 与裸表达式两种写法）
    return Boolean(evaluateCondition(when, context));
  } catch (error) {
    // 无法解析（含中文等）按恒真放行，避免误伤存量页面 —— 但不再静默：
    // 静默恒真会让「条件写错」表现为「条件完全不生效」，极难排查。
    console.warn('[interceptors] 生效条件解析失败，已按恒真放行：', when, error);
    return true;
  }
}

/** 前置链：顺序加工 request；命中 mock/fail 短路立即返回并中断后续规则与请求 */
export function applyBefore(
  rules: BeforeRequestRule[],
  request: PendingRequest,
  context: Record<string, any>,
): InterceptShort | undefined {
  for (const rule of activeRules(rules)) {
    if (!passWhen(rule.when, context)) continue;
    const { op } = rule;
    // 按当前环境选载荷（未配置该环境时回落主值），其余求值逻辑与过去一致
    const payload = pickEnvPayload('value' in rule ? rule.value : undefined, rule.valueByEnv, context.env);
    if (op === 'setHeader') {
      request.headers[rule.key] = String(resolveValue(payload, context) ?? '');
    } else if (op === 'delHeader') {
      delete request.headers[rule.key];
    } else if (op === 'setParam') {
      request.params[rule.key] = resolveValue(payload, context);
    } else if (op === 'delParam') {
      delete request.params[rule.key];
    } else if (op === 'setBody') {
      const value = resolveValue(payload, context);
      if (!rule.path) {
        request.data = value;
      } else if (request.data == null || (typeof request.data === 'object' && !Array.isArray(request.data))) {
        if (request.data == null) request.data = {};
        lodashSet(request.data, rule.path, value);
      }
      // 数组/字符串 body 且带 path：无法按路径落点，忽略（可整体替换）
    } else if (op === 'setTimeout') {
      const timeoutValue = Number(resolveValue(payload, context));
      if (!Number.isNaN(timeoutValue)) request.timeout = timeoutValue;
    } else if (op === 'mock') {
      return { kind: 'mock', data: resolveValue(payload, context) };
    } else if (op === 'fail') {
      // fail 没有 value：按环境的槽位覆盖的是 message
      const messageValue = pickEnvPayload(rule.message, rule.valueByEnv, context.env);
      return { kind: 'fail', message: String(resolveValue(messageValue, context) ?? '') || '接口被前置拦截器中止' };
    }
  }
  return undefined;
}

/** 后置链：顺序变换 data（raw 不加工），返回最终 data */
export function applyAfter(rules: AfterRequestRule[], data: any, raw: any, baseContext: Record<string, any>): any {
  let currentData = data;
  for (const rule of activeRules(rules)) {
    // 显式标成 Record<string, any>，保证能读到 baseContext 带下来的 env 等字段
    const context: Record<string, any> = { ...baseContext, data: currentData, raw };
    if (!passWhen(rule.when, context)) continue;
    const { op } = rule;
    // 按当前环境选载荷（未配置该环境时回落主值）
    const payload = pickEnvPayload('value' in rule ? rule.value : undefined, rule.valueByEnv, context.env);
    if (op === 'pick') {
      currentData = get(currentData, rule.path);
    } else if (op === 'replace') {
      currentData = resolveValue(payload, context);
    } else if (op === 'setColumn') {
      const rows = rule.path ? get(currentData, rule.path) : Array.isArray(currentData) ? currentData : undefined;
      if (Array.isArray(rows)) {
        rows.forEach((row, index) => {
          lodashSet(row, rule.field, resolveValue(payload, { ...context, data: row, row, index }));
        });
      }
    }
  }
  return currentData;
}

/** 是否有启用中的规则（视图/徽标判定用） */
export function hasInterceptors(interceptors?: RequestInterceptors): boolean {
  return !!(interceptors && (activeRules(interceptors.before).length || activeRules(interceptors.after).length));
}

/** 启用规则计数（徽标展示用） */
export function interceptorsCount(interceptors?: RequestInterceptors): { before: number; after: number } {
  return { before: activeRules(interceptors?.before).length, after: activeRules(interceptors?.after).length };
}
