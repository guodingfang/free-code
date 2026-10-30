import type { ComItemType, ComponentSlotDef } from '@free-code/types';
import { configRegistry } from '@free-code/components';

/**
 * 页面大纲的树数据：把 `node.slots[].elements` 转成 ElTree 能吃的 `children`。
 *
 * 具名插槽生成虚拟分组节点（`_virtual: true`），id 固定为 `${parentId}::slot::${slotName}`——
 * `default-expanded-keys`、`current-node-key` 与拖拽回写都依赖它。虚拟分组没有 elementsMap 条目，
 * 不能选中/改名/拖拽，落进 store 前必须换回「父节点 + slotName」（见 PageTree/index.tsx 的 handleDragEnd）。
 */
export const VIRTUAL_SLOT_TYPE = '__slot__';

export type TreeRowData = Omit<ComItemType, 'name'> & {
  name: string;
  /** 虚拟插槽分组标记 */
  _virtual?: true;
  /** 仅虚拟分组携带：所属插槽名 / 宿主节点 id */
  _slotName?: string;
  _slotParentId?: string;
};

/** 插槽名兜底文案（Schema 没给 label 时用） */
const SLOT_LABELS: Record<string, string> = {
  header: '头部',
  footer: '底部',
  default: '内容',
};

/** 组件 Schema 声明的具名插槽（排除 default 与仅供拖入区展示的 virtual 条目） */
function declaredNamedSlots(type: string): ComponentSlotDef[] {
  const defs = (configRegistry as Record<string, any>)?.[type]?.slots as ComponentSlotDef[] | undefined;
  return (defs || []).filter((def) => Boolean(def?.name) && def.name !== 'default' && !def.virtual);
}

function createSlotGroup(host: ComItemType, slotName: string, elements: ComItemType[]): TreeRowData {
  const declared = declaredNamedSlots(host.type).find((def) => def.name === slotName);
  const label = declared?.label || SLOT_LABELS[slotName] || slotName;
  return {
    id: `${host.id}::slot::${slotName}`,
    type: VIRTUAL_SLOT_TYPE,
    name: label,
    parentId: host.id,
    elements: elements.map((child) => transformTree(child)),
    _virtual: true,
    _slotName: slotName,
    _slotParentId: host.id,
  };
}

/** isRoot：页面根节点；页面级没有插槽存储，不生成分组 */
export function transformTree(node: ComItemType, isRoot = false): TreeRowData {
  const children: TreeRowData[] = (node.elements || []).map((child) => transformTree(child));
  const groups: TreeRowData[] = [];

  if (!isRoot) {
    const seen = new Set<string>();
    const pushGroup = (slotName: string, elements: ComItemType[]) => {
      if (seen.has(slotName)) return;
      seen.add(slotName);
      groups.push(createSlotGroup(node, slotName, elements));
    };

    (node.slots || []).forEach((slot) => {
      // 脏数据：default 误写进 slots 时平铺回默认内容，不建分组
      if (slot.name === 'default') {
        children.push(...(slot.elements || []).map((child) => transformTree(child)));
        return;
      }
      pushGroup(slot.name, slot.elements || []);
    });

    // Schema 声明了但还没有数据的插槽也渲染成空分组，作为拖入目标
    declaredNamedSlots(node.type).forEach((def) => pushGroup(def.name, []));
  }

  // ElTree 的 children 取 `elements`，`slots` 不再参与渲染
  const { slots: _slots, ...rest } = node;
  return {
    ...rest,
    name: String(node.name ?? node.type),
    elements: [...children, ...groups],
  } as TreeRowData;
}
