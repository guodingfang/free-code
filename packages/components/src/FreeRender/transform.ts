import { cloneDeep, get, has, set, unset } from 'lodash-es';
import type { ApiTransform } from '@free-code/types';
import { hasExpression, resolveExpressions } from '@free-code/utils';

/** 常量字符串 → JS 值（与 EventActionDialog.parseArgValue 同语义；放共享层避免跨包依赖） */
function parseConstValue(s: string): any {
  const t = (s ?? '').trim();
  if (!t) return '';
  if (t === 'true') return true;
  if (t === 'false') return false;
  if (t === 'null') return null;
  if (!Number.isNaN(Number(t))) return Number(t);
  if ((t.startsWith('{') && t.endsWith('}')) || (t.startsWith('[') && t.endsWith(']'))) {
    try {
      return JSON.parse(t);
    } catch {
      return s;
    }
  }
  return s;
}

/**
 * 区分「常量 vs 表达式」：含 {{ }} 走表达式（纯表达式返回任意类型，混合文本字符串插值），
 * 否则按常量解析。求值 context 由调用方注入 item（当前数据项）。
 */
function resolveTransformValue(raw: string, ctx: Record<string, any>): any {
  if (typeof raw !== 'string' || !hasExpression(raw)) return parseConstValue(raw);
  return resolveExpressions(raw, ctx);
}

function applyRename(target: Record<string, any>, from: string, to: string): void {
  if (!target || typeof target !== 'object') return;
  if (from === to) return; // 自改名：先 set 再 unset 会把字段误删
  if (!has(target, from)) return; // 源路径不存在则跳过
  set(target, to, get(target, from));
  unset(target, from);
}

function applySetValue(target: Record<string, any>, field: string, raw: string, ctx: Record<string, any>): void {
  if (!target || typeof target !== 'object') return;
  set(target, field, resolveTransformValue(raw, ctx));
}

/**
 * 字段投影：按 mapping { 目标字段: 源字段路径 } 从 source 取字段组装新对象。
 * 源字段路径不存在则跳过；目标/源字段任一为空跳过；未列出的字段被丢弃。
 */
function applyMapTo(source: Record<string, any>, mapping: Record<string, string>): Record<string, any> {
  const result: Record<string, any> = {};
  if (!mapping || typeof mapping !== 'object') return result;
  Object.entries(mapping).forEach(([target, src]) => {
    if (!target || !src) return;
    if (has(source, src)) set(result, target, get(source, src));
  });
  return result;
}

/**
 * 数组 → 键值字典：{ [item[keyField]]: item[valueField] }；valueField 留空取整行。
 * 无有效 key 的元素跳过；keyField 支持点号路径。
 */
function applyToDict(arr: any[], keyField: string, valueField?: string): Record<string, any> {
  const result: Record<string, any> = {};
  arr.forEach((item) => {
    if (item == null || typeof item !== 'object') return;
    const key = get(item, keyField);
    if (key === undefined || key === null || key === '') return;
    result[key] = valueField ? get(item, valueField) : item;
  });
  return result;
}

/**
 * 对「数据项」应用单条逐项规则（rename / setValue / mapTo）：
 * - 数组 → 逐项递归（item 指向每个元素）；
 * - 单对象 → 直接应用（mapTo 返回投影后的新对象，其余原地修改）；
 * - 非对象值（string/number 等）→ 原样返回；
 * - 单条规则对单个 item 的异常仅 console.warn 并跳过，不影响其他项。
 */
function applyItemRule(node: any, t: ApiTransform, baseCtx: Record<string, any>): any {
  if (node == null || typeof node !== 'object') return node;
  if (Array.isArray(node)) {
    node.forEach((it, idx) => {
      node[idx] = applyItemRule(it, t, baseCtx);
    });
    return node;
  }
  try {
    const itemCtx = { ...baseCtx, item: node };
    if (t.type === 'rename') applyRename(node, t.from, t.to);
    else if (t.type === 'setValue') applySetValue(node, t.field, t.value, itemCtx);
    else if (t.type === 'mapTo') return applyMapTo(node, t.mapping);
  } catch (e) {
    console.warn('[applyTransforms] 规则执行失败，已跳过：', t, e);
  }
  return node;
}

/**
 * 对数据执行转换管道（纯函数，不改动入参与 dataStore 原始数据）：
 * - 多条按声明顺序执行，前一条结果作为后一条入参；
 * - 内部 cloneDeep，绝不修改入参引用；空转换直接返回原数据（不 clone，与无转换行为一致）；
 * - rename / setValue / mapTo 为逐项规则（数组逐项、单对象直接、mapTo 投影为新对象）；
 * - toDict 为整数组折叠规则（仅对数组生效，前一步是对象/标量时跳过并告警）；
 * - 每条规则可选 `path`：操作 sourceField 提取后的子路径，不影响其他字段。
 */
export function applyTransforms(
  data: any,
  transforms: ApiTransform[] | undefined,
  baseCtx: Record<string, any>,
): any {
  if (!Array.isArray(transforms) || transforms.length === 0) return data;
  let cur = cloneDeep(data);
  for (const t of transforms) {
    try {
      // path 模式：定位到子树 → 执行规则 → 写回
      if (t.path) {
        const sub = get(cur, t.path);
        if (sub == null) continue;
        const result = t.type === 'toDict' ? (Array.isArray(sub) ? applyToDict(sub, t.keyField, t.valueField) : sub) : applyItemRule(sub, t, baseCtx);
        set(cur, t.path, result);
      } else {
        if (t.type === 'toDict') {
          if (Array.isArray(cur)) cur = applyToDict(cur, t.keyField, t.valueField);
          else console.warn('[applyTransforms] toDict 仅支持数组数据，已跳过：', t);
        } else {
          cur = applyItemRule(cur, t, baseCtx);
        }
      }
    } catch (e) {
      console.warn('[applyTransforms] 规则执行失败，已跳过：', t, e);
    }
  }
  return cur;
}
