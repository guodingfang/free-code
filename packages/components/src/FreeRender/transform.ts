import { cloneDeep, get, has, set, unset } from 'lodash-es';
import type { ApiTransform } from '@free-code/types';
import { hasExpression, resolveExpressions } from '@free-code/utils';

/** 常量字符串 → JS 值；与 EventActionDialog.parseArgValue 同语义 */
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

/** 含 {{ }} 走表达式（纯表达式返回任意类型，混合文本插值），否则按常量解析 */
function resolveTransformValue(raw: string, context: Record<string, any>): any {
  if (typeof raw !== 'string' || !hasExpression(raw)) return parseConstValue(raw);
  return resolveExpressions(raw, context);
}

function applyRename(target: Record<string, any>, from: string, to: string): void {
  if (!target || typeof target !== 'object') return;
  if (from === to) return; // 自改名：先 set 再 unset 会把字段误删
  if (!has(target, from)) return;
  set(target, to, get(target, from));
  unset(target, from);
}

function applySetValue(target: Record<string, any>, field: string, raw: string, context: Record<string, any>): void {
  if (!target || typeof target !== 'object') return;
  set(target, field, resolveTransformValue(raw, context));
}

/** 字段投影：{ 目标字段: 源字段路径 }；未列出的字段丢弃 */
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
 * 对单个数据项应用一条逐项规则（数组逐项递归、单对象直接应用、非对象原样返回），
 * children 数组按同一规则递归；单项异常只 warn 并跳过。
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
    if (rule.type === 'mapTo') {
      const projected = applyMapTo(node, rule.mapping);
      // 映射表没写到 children 时，投影会把子树丢掉：从源节点补回，并按同一映射递归投影；
      // 映射表自己写了 children 的，也把子树按同一映射处理一遍
      if (!has(projected, 'children') && Array.isArray(node.children)) {
        projected.children = applyItemRule(node.children, rule, baseContext);
      } else if (Array.isArray(projected.children)) {
        projected.children = applyItemRule(projected.children, rule, baseContext);
      }
      return projected;
    }
    const itemContext = { ...baseContext, item: node };
    if (rule.type === 'rename') applyRename(node, rule.from, rule.to);
    else if (rule.type === 'setValue') applySetValue(node, rule.field, rule.value, itemContext);
    // children 子节点套用同一规则，嵌套数据才不会只处理第一层
    if (Array.isArray(node.children)) node.children = applyItemRule(node.children, rule, baseContext);
    return node;
  } catch (error) {
    console.warn('[applyTransforms] 规则执行失败，已跳过：', rule, error);
  }
  return node;
}

/**
 * 执行转换管道（纯函数，不改动入参与 dataStore 原始数据）：
 * 多条按声明顺序串联，内部 cloneDeep；rename/setValue/mapTo 逐项并对 children 递归，
 * toDict 只对数组折叠；每条规则可选 `path` 作用于子路径。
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
