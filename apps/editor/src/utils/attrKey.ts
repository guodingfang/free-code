import { toPropName } from './nestedModel';

/** buildAttrKey 只关心这几个字段，结构化签名让纯数据 Schema 也能直接传进来 */
export interface AttrKeySource {
  type?: unknown;
  key?: unknown;
  name?: string | (string | number)[];
  label?: unknown;
}

/**
 * attrs 的 VNode key 必须加位置索引：Schema 里分组标题与字段可能同名，重复 key 会让面板越堆越多。
 */
export function buildAttrKey(item: AttrKeySource, index: number): string {
  const explicitKey = item.key ? String(item.key) : '';
  const token = explicitKey || (item.name ? toPropName(item.name) : '') || String(item.label ?? '');
  return `${index}:${String(item.type ?? '')}:${token}`;
}
