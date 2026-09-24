import type { ComItemType, ComponentType } from '@free-code/types';
import { createId } from '@free-code/utils';
import { cloneDeep } from 'lodash-es';
import { toRaw } from 'vue';

/**
 * 递归克隆整棵子树，自动重映射所有 ID
 *
 * @param sourceTreeNode — 源节点在 elements 树中的 ComItemType
 * @param elementsMap — 全局 ComponentType 映射表
 * @returns 克隆后的 { tree, component }，tree 用于插入 elements 树，component 用于写入 elementsMap
 */
export function cloneElementTree(
  sourceTreeNode: ComItemType,
  elementsMap: Record<string, ComponentType>,
): { tree: ComItemType; component: ComponentType } {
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
    const original = toRaw(elementsMap[node.id]) as ComponentType;
    if (!original) {
      return {
        tree: { ...node, parentId: newParentId, elements: [], slots: undefined },
        component: { ...node, parentId: newParentId, elements: [], slots: undefined } as unknown as ComponentType,
      };
    }
    const newId = idMap.get(node.id) || createId(original.type || 'Copy');

    // 克隆 elements
    const clonedChildren = node.elements?.map((child) => cloneNode(child, newId, false)) || [];

    // 克隆 slots
    const clonedSlots =
      node.slots?.map((slot) => ({
        name: slot.name,
        elements: slot.elements?.map((child) => cloneNode(child, newId, false)) || [],
      })) || [];

    const component: ComponentType = cloneDeep({
      ...original,
      id: newId,
      parentId: newParentId,
      name: isRoot ? `${original.name}_copy` : original.name,
      elements: clonedChildren.map((item) => item.component),
      slots:
        clonedSlots.length > 0
          ? clonedSlots.map((slot) => ({ name: slot.name, elements: slot.elements.map((item: any) => item.component) }))
          : undefined,
    });

    // 更新 config.props.items 中的子标签 id/label/name（Tabs 专用）
    if (component.type === 'Tabs') {
      if (component.config?.props?.items) {
        component.config.props.items = component.config.props.items.map((item: any) => ({
          ...item,
          id: idMap.get(item.id) || item.id,
          label: `${item.label}_copy`,
          name: `${item.name}_copy`,
        }));
        // 同步默认激活项
        if (component.config.props.defaultActiveKey) {
          component.config.props.defaultActiveKey = `${component.config.props.defaultActiveKey}_copy`;
        }
      }
    }

    // 子 Tab 的 label / name 加 _copy 后缀以区分
    if (component.type === 'Tab') {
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

/** 递归将 ComponentType 及其所有子孙写入 elementsMap（含 slots） */
export function writeAllToMap(item: ComponentType, elementsMap: Record<string, ComponentType>) {
  elementsMap[item.id] = item;
  item.elements?.forEach((child) => writeAllToMap(child as ComponentType, elementsMap));
  item.slots?.forEach((slot) => {
    slot.elements?.forEach((child) => writeAllToMap(child as ComponentType, elementsMap));
  });
}
