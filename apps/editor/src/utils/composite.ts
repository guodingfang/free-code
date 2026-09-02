import { cloneDeep } from 'lodash-es';
import { createId } from '@free-code/utils';
import { configRegistry } from '@free-code/components';
import { usePageStore } from '@free-code/store';
import { cloneElementTree, writeAllToMap } from '@free-code/store/src/modules/editor/cloneUtils';
import type { ComItemType, ComponentAssetContent, ComponentType } from '@free-code/types';

/**
 * 组合组件定义 → 页面可插入的 { tree[], component }。
 * - 对 def.elements 每个 root 调 cloneElementTree（ID 全量重映射，含 slots）；
 * - 组装一个 Composite wrapper（config 读 configRegistry['Composite'].config 深拷贝）；
 * - 返回的 tree 通常只含 1 个轻量 wrapper，component 为完整 wrapper（elements=克隆子树）。
 */
export function materializeComposite(
  def: ComponentAssetContent,
  name: string,
): { tree: ComItemType[]; component: ComponentType } {
  const wrapperId = createId('Composite');
  const wrapperConfig = cloneDeep(configRegistry['Composite']?.config || {});

  const roots: ComItemType[] = [];
  const comps: ComponentType[] = [];
  (def.elements || []).forEach((root) => {
    const { tree, component } = cloneElementTree(root, def.elementsMap);
    tree.parentId = wrapperId;
    component.parentId = wrapperId;
    roots.push(tree);
    comps.push(component);
  });

  const component: ComponentType = {
    id: wrapperId,
    type: 'Composite',
    name,
    config: wrapperConfig,
    events: [],
    methods: [],
    api: {},
    elements: comps,
  };
  const tree: ComItemType = { id: wrapperId, type: 'Composite', name, elements: roots };
  return { tree: [tree], component };
}

/** 由完整 ComponentType 递归生成轻量树节点（与 elements 树同构） */
const lightOf = (c: ComponentType): ComItemType => ({
  id: c.id,
  type: c.type,
  name: c.name,
  elements: (c.elements || []).map(lightOf),
  slots: c.slots?.map((s) => ({ name: s.name, elements: s.elements.map(lightOf) })),
});

/**
 * 序列化当前选中子树为组件资产 content（存为组合组件用）。
 * - 根取 pageStore.elementsMap[selectedId]，深拷贝后 parentId 置空；
 * - elementsMap 用 writeAllToMap 收集「选中 + 全部后代（含 slots）」；
 * - 返回 { elements: [lightRoot], elementsMap }。
 */
export function serializeSelection(selectedId: string): ComponentAssetContent | null {
  const pageStore = usePageStore();
  const selected = pageStore.elementsMap[selectedId];
  if (!selected) return null;

  const root = cloneDeep(selected);
  root.parentId = undefined;
  const map: Record<string, ComponentType> = {};
  writeAllToMap(root, map);

  return { elements: [lightOf(root)], elementsMap: map };
}
