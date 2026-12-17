import type { ComponentEntryType, ComItemType } from '@free-code/types';
import type { PageStructureRow } from './types';

/**
 * 结构树只保证「id + 子节点」，组件的 type / name 在 elementsMap 里
 * （编辑器靠 elementsMap 补，管理端不补就会渲染成空名称、空类型）。
 */

/** 两边都没有 type 时退回 id 前缀：`Select_9vbvuhhg6i` → `Select`，总比一格空白可读 */
function typeOf(element: ComItemType, entry?: ComponentEntryType): string {
  const direct = element.type || entry?.type;
  if (direct) return String(direct);
  const prefix = element.id.split('_')[0];
  return prefix || element.id;
}

/** 把 elements 树按深度展平成表格行；具名插槽里的子组件与默认子组件同等对待 */
export function flattenStructureRows(
  elements: ComItemType[] | undefined,
  elementsMap: Record<string, ComponentEntryType> | undefined,
): PageStructureRow[] {
  const rows: PageStructureRow[] = [];

  const walk = (nodes: ComItemType[] | undefined, depth: number): void => {
    (nodes || []).forEach((element) => {
      const entry = elementsMap?.[element.id];
      const slotChildren = (element.slots || []).flatMap((slot) => slot.elements || []);
      const children = [...(element.elements || []), ...slotChildren];
      const type = typeOf(element, entry);
      const rawName = element.name ?? entry?.name;
      rows.push({
        id: element.id,
        name: rawName === undefined || rawName === null || rawName === '' ? type : String(rawName),
        type,
        depth,
        childCount: children.length,
      });
      walk(children, depth + 1);
    });
  };

  walk(elements, 0);
  return rows;
}
