import { toPropName } from './nestedModel';

/** buildAttrKey 只关心这几个字段，结构化签名让纯数据 Schema 也能直接传进来 */
export interface AttrKeySource {
  type?: unknown;
  key?: unknown;
  name?: string | (string | number)[];
  label?: unknown;
}

/**
 * 属性面板 attrs 列表的 VNode key。
 *
 * 不能直接用 `item.key || 字段名`：图表 Schema 里分组标题的 key 与字段名同名
 * （Title key:'animation' ↔ Switch name:'animation'、Title key:'title' ↔ Input name:'title'）。
 * 同一列表出现重复 key 时，Vue 的 keyed diff 把其中一份当成新节点反复 mount、旧节点不回收，
 * 面板顶部就会越堆越多。位置索引保证同一列表内必然唯一，不用改各组件的 Schema。
 */
export function buildAttrKey(item: AttrKeySource, index: number): string {
  const explicitKey = item.key ? String(item.key) : '';
  const token = explicitKey || (item.name ? toPropName(item.name) : '') || String(item.label ?? '');
  return `${index}:${String(item.type ?? '')}:${token}`;
}
