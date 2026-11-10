import { cloneDeep } from 'lodash-es';
import { createId } from '@free-code/utils';
import { configRegistry } from '@free-code/components/core';
import { usePageStore } from '@free-code/store';
import { cloneElementTree, writeEntryTree } from '@free-code/store/src/modules/editor/cloneUtils';
import { findNodeById } from '@free-code/store/src/modules/editor/treeUtils';
import type { ComponentAssetContent, ComponentEntryType, ComItemType, ComponentType } from '@free-code/types';

/**
 * 组合组件 → 可插入的 `{ tree, component }`：克隆子树并重映射 ID，外层包一个 Composite wrapper。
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
 * 序列化选中子树为资产 content：走树 + 扁平表拿最新属性，且不重命名。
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
