import type { ComItemType, ComponentEntryType, ComponentType } from '@free-code/types';
import { createId } from '@free-code/utils';
import { cloneDeep } from 'lodash-es';
import { toRaw } from 'vue';

/** cloneElementTree 的可选行为 */
export interface CloneElementTreeOptions {
  /**
   * 「同页复制」改名：根节点与 Tabs 默认页签加 `_copy`。默认 true；
   * 存为组合组件时传 false —— 抽成资产不该带后缀。
   */
  renameForCopy?: boolean;
}

/**
 * 把带子树的组件对象拆成 elementsMap 的扁平条目（丢掉 elements / slots）。
 * 深拷贝，条目与树节点不共享引用（也避免与模块级 Schema 的共享 config 同一个对象）。
 */
export function toEntry<T>(component: ComponentType<T> & { targetSlot?: string }): ComponentEntryType<T> {
  const { elements, slots, targetSlot, ...own } = component;
  return cloneDeep(own);
}

/** 完整组件（可含子树）→ 轻量树节点：数据留在 elementsMap，结构只进 elements 树 */
export function toLightTree(component: ComponentType): ComItemType {
  const slotGroups = (component.slots || [])
    .map((slot) => ({ name: slot.name, elements: slot.elements.map((child) => toLightTree(child)) }))
    .filter((slot) => slot.elements.length > 0);
  return {
    id: component.id,
    type: component.type,
    name: component.name,
    parentId: component.parentId,
    elements: (component.elements || []).map((child) => toLightTree(child)),
    ...(slotGroups.length ? { slots: slotGroups } : {}),
  };
}

/**
 * 递归把组件及其所有子孙按 id 登记进 elementsMap（含 slots）。
 * 只登记每个组件的自身数据，子结构不落表 —— 结构以 elements 树为唯一来源。
 */
export function writeEntryTree(item: ComponentType, elementsMap: Record<string, ComponentEntryType>) {
  elementsMap[item.id] = toEntry(item);
  item.elements?.forEach((child) => writeEntryTree(child as ComponentType, elementsMap));
  item.slots?.forEach((slot) => {
    slot.elements?.forEach((child) => writeEntryTree(child as ComponentType, elementsMap));
  });
}

/**
 * 兼容存量页面：剥离 elementsMap 条目里内嵌的子结构与过程字段（targetSlot）。
 * 条目级浅删一次即可（这些字段都挂在条目顶层），结构以 elements 树为准。
 */
export function normalizeElementsMap(elementsMap: Record<string, any> | undefined): Record<string, ComponentEntryType> {
  const normalized: Record<string, ComponentEntryType> = {};
  Object.values(elementsMap || {}).forEach((entry: any) => {
    if (!entry || typeof entry !== 'object' || typeof entry.id !== 'string') return;
    const { elements, slots, targetSlot, ...own } = entry;
    normalized[entry.id] = own as ComponentEntryType;
  });
  return normalized;
}

/**
 * 递归克隆整棵子树并重映射全部 ID。
 * 返回的 tree 插入 elements 树，component 写入 elementsMap。
 */
export function cloneElementTree(
  sourceTreeNode: ComItemType,
  elementsMap: Record<string, ComponentEntryType>,
  options: CloneElementTreeOptions = {},
): { tree: ComItemType; component: ComponentType } {
  const { renameForCopy = true } = options;

  // 第一次遍历：构建 oldId → newId 映射（含 slots）
  const idMap = new Map<string, string>();
  const buildIdMap = (node: ComItemType) => {
    const newId = createId((elementsMap[node.id]?.type as string) || node.type || 'Copy');
    idMap.set(node.id, newId);
    node.elements?.forEach((child) => buildIdMap(child));
    // 遍历 slots
    node.slots?.forEach((slot) => {
      slot.elements?.forEach((child) => buildIdMap(child));
    });
  };
  buildIdMap(sourceTreeNode);

  // 第二次遍历：递归克隆，使用 idMap 替换所有 ID
  const cloneNode = (
    node: ComItemType,
    newParentId: string | undefined,
    isRoot: boolean,
  ): { tree: ComItemType; component: ComponentType } => {
    const original = toRaw(elementsMap[node.id]) as ComponentEntryType | undefined;
    const newId = idMap.get(node.id) || createId((original?.type as string) || node.type || 'Copy');

    // 克隆 elements
    const clonedChildren = node.elements?.map((child) => cloneNode(child, newId, false)) || [];

    // 克隆 slots
    const clonedSlots =
      node.slots?.map((slot) => ({
        name: slot.name,
        elements: slot.elements?.map((child) => cloneNode(child, newId, false)) || [],
      })) || [];

    if (!original) {
      // map 里没有对应条目（脏数据）：结构照抄树，数据缺省
      const stub = {
        id: newId,
        type: node.type,
        name: node.name,
        parentId: newParentId,
        elements: clonedChildren.map((item) => item.tree),
        slots:
          clonedSlots.length > 0
            ? clonedSlots.map((slot) => ({ name: slot.name, elements: slot.elements.map((item) => item.tree) }))
            : undefined,
      };
      return { tree: stub, component: stub as unknown as ComponentType };
    }

    const component: ComponentType = cloneDeep({
      ...original,
      id: newId,
      parentId: newParentId,
      name: isRoot && renameForCopy ? `${original.name}_copy` : original.name,
      elements: clonedChildren.map((item) => item.component),
      slots:
        clonedSlots.length > 0
          ? clonedSlots.map((slot) => ({ name: slot.name, elements: slot.elements.map((item: any) => item.component) }))
          : undefined,
    });

    // Tabs：defaultActiveKey 存的是 Tab 子节点的 name（不是 id）。只有它指向本次被复制的
    // Tab 时才跟着加后缀 —— 指向子树外的页签时保持原值，否则会写坏。
    if (renameForCopy && component.type === 'Tabs') {
      const activeName = component.config?.props?.defaultActiveKey;
      if (activeName) {
        const tabChildren = [
          ...(node.elements || []),
          ...(node.slots || []).flatMap((slot) => slot.elements || []),
        ].filter((child) => child.type === 'Tab');
        const pointsAtCopiedTab = tabChildren.some(
          (child) => elementsMap[child.id]?.config?.props?.name === activeName,
        );
        if (pointsAtCopiedTab) component.config.props.defaultActiveKey = `${activeName}_copy`;
      }
    }

    // 子 Tab 的 label / name 加 _copy 后缀以区分
    if (renameForCopy && component.type === 'Tab' && component.config?.props) {
      component.config.props.label = `${component.config.props.label}_copy`;
      component.config.props.name = `${component.config.props.name}_copy`;
    }

    if (component.config?.props?.formItem) {
      component.config.props.formItem.name = createId((original.type as string) || 'Copy', 6);
    }

    const tree: ComItemType = {
      id: newId,
      type: original.type as string,
      name: component.name,
      parentId: newParentId,
      elements: clonedChildren.map((item) => item.tree),
      slots:
        clonedSlots.length > 0
          ? clonedSlots.map((slot) => ({ name: slot.name, elements: slot.elements.map((item: any) => item.tree) }))
          : undefined,
    };

    return { tree, component };
  };

  return cloneNode(sourceTreeNode, sourceTreeNode.parentId, true);
}
