import type { AfterRequestRule, BeforeRequestRule, RequestInterceptors } from '@free-code/types';
import { evaluateExpression, resolveExpressions } from '@free-code/utils';
import { get, set as lodashSet } from 'lodash-es';

/**
 * 请求拦截器运行时（纯逻辑，无 Pinia/Vue 依赖）
 *
 * 规则 value 存 raw JSON：字符串含 {{ }} 时经 resolveExpressions 求值（整串可返回任意类型），
 * 其余按常量直通；when 为条件（含 {{ }} 或裸表达式均可由安全引擎解析，空串恒真）。
 * 表达式 ctx 由调用方构造（标准 { apis, vars }，可追加 env/data/raw/row/index）。
 */

/** 已组好的请求（before 仅加工 headers/params/timeout/data；url/baseURL/method 只读不动） */
export interface PendingRequest {
  url: string;
  baseURL?: string;
  method: string;
  headers: Record<string, string>;
  params: Record<string, any>;
  timeout?: number;
  data?: any;
}

/** 前置短路结果 */
export interface InterceptShort {
  kind: 'mock' | 'fail';
  /** mock：直接作为成功 data（不发请求） */
  data?: any;
  /** fail：错误信息（走失败路径；有 mockData 则照常回退） */
  message?: string;
}

/** 仅取启用规则（enabled !== false） */
export function activeRules<T extends { enabled?: boolean }>(rules?: T[]): T[] {
  return (rules || []).filter((r) => r.enabled !== false);
}

function resolveValue(v: unknown, ctx: Record<string, any>): any {
  if (typeof v === 'string' && v.includes('{{')) return resolveExpressions(v, ctx);
  return v;
}

function passWhen(when: string | undefined, ctx: Record<string, any>): boolean {
  if (!when || !when.trim()) return true;
  try {
    return Boolean(evaluateExpression(when, ctx));
  } catch {
    // 无法解析（含中文等）按恒真放行，避免误伤
    return true;
  }
}

/** 前置链：顺序加工 req；命中 mock/fail 短路立即返回并中断后续规则与请求 */
export function applyBefore(
  rules: BeforeRequestRule[],
  req: PendingRequest,
  ctx: Record<string, any>,
): InterceptShort | undefined {
  for (const r of activeRules(rules)) {
    if (!passWhen(r.when, ctx)) continue;
    const { op } = r;
    if (op === 'setHeader') {
      req.headers[r.key] = String(resolveValue(r.value, ctx) ?? '');
    } else if (op === 'delHeader') {
      delete req.headers[r.key];
    } else if (op === 'setParam') {
      req.params[r.key] = resolveValue(r.value, ctx);
    } else if (op === 'delParam') {
      delete req.params[r.key];
    } else if (op === 'setBody') {
      const v = resolveValue(r.value, ctx);
      if (!r.path) {
        req.data = v;
      } else if (req.data == null || (typeof req.data === 'object' && !Array.isArray(req.data))) {
        if (req.data == null) req.data = {};
        lodashSet(req.data, r.path, v);
      }
      // 数组/字符串 body 且带 path：无法按路径落点，忽略（可整体替换）
    } else if (op === 'setTimeout') {
      const n = Number(resolveValue(r.value, ctx));
      if (!Number.isNaN(n)) req.timeout = n;
    } else if (op === 'mock') {
      return { kind: 'mock', data: resolveValue(r.value, ctx) };
    } else if (op === 'fail') {
      return { kind: 'fail', message: String(resolveValue(r.message, ctx) ?? '') || '接口被前置拦截器中止' };
    }
  }
  return undefined;
}

/** 后置链：顺序变换 data（raw 不加工），返回最终 data */
export function applyAfter(rules: AfterRequestRule[], data: any, raw: any, baseCtx: Record<string, any>): any {
  let cur = data;
  for (const r of activeRules(rules)) {
    const ctx = { ...baseCtx, data: cur, raw };
    if (!passWhen(r.when, ctx)) continue;
    const { op } = r;
    if (op === 'pick') {
      cur = get(cur, r.path);
    } else if (op === 'replace') {
      cur = resolveValue(r.value, ctx);
    } else if (op === 'setColumn') {
      const rows = r.path ? get(cur, r.path) : Array.isArray(cur) ? cur : undefined;
      if (Array.isArray(rows)) {
        rows.forEach((row, index) => {
          lodashSet(row, r.field, resolveValue(r.value, { ...ctx, data: row, row, index }));
        });
      }
    }
  }
  return cur;
}

/** 是否有启用中的规则（视图/徽标判定用） */
export function hasInterceptors(ic?: RequestInterceptors): boolean {
  return !!(ic && (activeRules(ic.before).length || activeRules(ic.after).length));
}

/** 启用规则计数（徽标展示用） */
export function interceptorsCount(ic?: RequestInterceptors): { before: number; after: number } {
  return { before: activeRules(ic?.before).length, after: activeRules(ic?.after).length };
}
