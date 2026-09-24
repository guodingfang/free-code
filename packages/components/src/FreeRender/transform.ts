import { cloneDeep, get, has, set, unset } from 'lodash-es';
import type { ApiTransform } from '@free-code/types';
import { hasExpression, resolveExpressions } from '@free-code/utils';

/** 常量字符串 → JS 值（与 EventActionDialog.parseArgValue 同语义；放共享层避免跨包依赖） */
function parseConstValue(text: string): any {
  const trimmed = (text ?? '').trim();
  if (!trimmed) return '';
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  if (trimmed === 'null') return null;
  if (!Number.isNaN(Number(trimmed))) return Number(trimmed);
  if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
    try {
      return JSON.parse(trimmed);
    } catch {
      return text;
    }
  }
  return text;
}

/**
 * 区分「常量 vs 表达式」：含 {{ }} 走表达式（纯表达式返回任意类型，混合文本字符串插值），
 * 否则按常量解析。求值 context 由调用方注入 item（当前数据项）。
 */
function resolveTransformValue(raw: string, context: Record<string, any>): any {
  if (typeof raw !== 'string' || !hasExpression(raw)) return parseConstValue(raw);
  return resolveExpressions(raw, context);
}

function applyRename(target: Record<string, any>, from: string, to: string): void {
  if (!target || typeof target !== 'object') return;
  if (from === to) return; // 自改名：先 set 再 unset 会把字段误删
  if (!has(target, from)) return; // 源路径不存在则跳过
  set(target, to, get(target, from));
  unset(target, from);
}

function applySetValue(target: Record<string, any>, field: string, raw: string, context: Record<string, any>): void {
  if (!target || typeof target !== 'object') return;
  set(target, field, resolveTransformValue(raw, context));
}

/**
 * 字段投影：按 mapping { 目标字段: 源字段路径 } 从 source 取字段组装新对象。
 * 源字段路径不存在则跳过；目标/源字段任一为空跳过；未列出的字段被丢弃。
 */
function applyMapTo(source: Record<string, any>, mapping: Record<string, string>): Record<string, any> {
  const result: Record<string, any> = {};
  if (!mapping || typeof mapping !== 'object') return result;
  Object.entries(mapping).forEach(([target, sourcePath]) => {
    if (!target || !sourcePath) return;
    if (has(source, sourcePath)) set(result, target, get(source, sourcePath));
  });
  return result;
}

/**
 * 数组 → 键值字典：{ [item[keyField]]: item[valueField] }；valueField 留空取整行。
 * 无有效 key 的元素跳过；keyField 支持点号路径。
 */
function applyToDict(items: any[], keyField: string, valueField?: string): Record<string, any> {
  const result: Record<string, any> = {};
  items.forEach((item) => {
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
function applyItemRule(node: any, rule: ApiTransform, baseContext: Record<string, any>): any {
  if (node == null || typeof node !== 'object') return node;
  if (Array.isArray(node)) {
    node.forEach((item, index) => {
      node[index] = applyItemRule(item, rule, baseContext);
    });
    return node;
  }
  try {
    const itemContext = { ...baseContext, item: node };
    if (rule.type === 'rename') applyRename(node, rule.from, rule.to);
    else if (rule.type === 'setValue') applySetValue(node, rule.field, rule.value, itemContext);
    else if (rule.type === 'mapTo') return applyMapTo(node, rule.mapping);
  } catch (error) {
    console.warn('[applyTransforms] 规则执行失败，已跳过：', rule, error);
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
  baseContext: Record<string, any>,
): any {
  if (!Array.isArray(transforms) || transforms.length === 0) return data;
  let currentData = cloneDeep(data);
  for (const rule of transforms) {
    try {
      // path 模式：定位到子树 → 执行规则 → 写回
      if (rule.path) {
        const subTree = get(currentData, rule.path);
        if (subTree == null) continue;
        const result =
          rule.type === 'toDict'
            ? Array.isArray(subTree)
              ? applyToDict(subTree, rule.keyField, rule.valueField)
              : subTree
            : applyItemRule(subTree, rule, baseContext);
        set(currentData, rule.path, result);
      } else {
        if (rule.type === 'toDict') {
          if (Array.isArray(currentData)) currentData = applyToDict(currentData, rule.keyField, rule.valueField);
          else console.warn('[applyTransforms] toDict 仅支持数组数据，已跳过：', rule);
        } else {
          currentData = applyItemRule(currentData, rule, baseContext);
        }
      }
    } catch (error) {
      console.warn('[applyTransforms] 规则执行失败，已跳过：', rule, error);
    }
  }
  return currentData;
}
