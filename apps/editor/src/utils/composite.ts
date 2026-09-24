import { cloneDeep } from 'lodash-es';
import { createId } from '@free-code/utils';
import { configRegistry } from '@free-code/components';
import { usePageStore } from '@free-code/store';
import { cloneElementTree, writeEntryTree } from '@free-code/store/src/modules/editor/cloneUtils';
import { findNodeById } from '@free-code/store/src/modules/editor/treeUtils';
import type { ComponentAssetContent, ComponentEntryType, ComItemType, ComponentType } from '@free-code/types';

/**
 * 组合组件定义 → 页面可插入的 { tree[], component }。
 * - 对 asset.elements 每个 root 调 cloneElementTree（ID 全量重映射，含 slots）；
 * - 组装一个 Composite wrapper（config 读 configRegistry['Composite'].config 深拷贝）；
 * - 返回的 tree 通常只含 1 个轻量 wrapper，component 为完整 wrapper（elements=克隆子树）。
 */
export function materializeComposite(
  asset: ComponentAssetContent,
  name: string,
): { tree: ComItemType[]; component: ComponentType } {
  const wrapperId = createId('Composite');
  const wrapperConfig = cloneDeep(configRegistry['Composite']?.config || {});

  const roots: ComItemType[] = [];
  const components: ComponentType[] = [];
  (asset.elements || []).forEach((root) => {
    const { tree, component } = cloneElementTree(root, asset.elementsMap);
    tree.parentId = wrapperId;
    component.parentId = wrapperId;
    roots.push(tree);
    components.push(component);
  });

  const component: ComponentType = {
    id: wrapperId,
    type: 'Composite',
    name,
    config: wrapperConfig,
    events: [],
    methods: [],
    api: {},
    elements: components,
  };
  const tree: ComItemType = { id: wrapperId, type: 'Composite', name, elements: roots };
  return { tree: [tree], component };
}

/**
 * 序列化当前选中子树为组件资产 content（存为组合组件用）。
 * 与 editorStore.copyElement 同款写法：结构走 elements 树，数据按 id 查扁平表，
 * 所以存下来的一定是当前最新属性（走 map 的内嵌副本会存到改属性之前的旧值）。
 * 传 renameForCopy: false —— 这是抽成资产，不该给名字加 `_copy`。
 */
export function serializeSelection(selectedId: string): ComponentAssetContent | null {
  const pageStore = usePageStore();
  const sourceTreeNode = findNodeById(pageStore.elements, selectedId);
  if (!sourceTreeNode) return null;

  const { tree, component } = cloneElementTree(sourceTreeNode, pageStore.elementsMap, { renameForCopy: false });
  tree.parentId = undefined;
  component.parentId = undefined;

  const elementsMap: Record<string, ComponentEntryType> = {};
  writeEntryTree(component, elementsMap);
  return { elements: [tree], elementsMap };
}
