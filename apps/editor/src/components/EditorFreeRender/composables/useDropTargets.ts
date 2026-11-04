import { useDrop } from 'vue3-dnd';
import type { ComItemType, ComponentSlotDef, IDragTargetItem } from '@free-code/types';
import { resolveComponentConfig } from '@free-code/components';
import { useEditorStore, useComponentStore } from '@free-code/store';
import { materializeComposite } from '@/utils/composite';

/**
 * 递归可拖放子元素 —— useDrop 在 setup 中调用，避免每次渲染泄漏 DnD 监听器。
 * 所有插槽（含 default 末尾）的 drop 连接器在 setup 中一次性创建，引用稳定。
 */
export function useDropTargets(options: { element: () => ComItemType; slots: () => ComponentSlotDef[] }) {
  const editorStore = useEditorStore();
  const componentStore = useComponentStore();

  const canDrop = (item: IDragTargetItem) => {
    if (editorStore.isPreview) return false;
    if (!item?.type) return true;
    // childTypes 后端是扁平列表，限制对所有插槽统一生效，故不传插槽名；
    // 组合组件统一拖成 type=Composite，按资产 code 判定才能区分具体是哪个组合组件
    const childType = item.type === 'Composite' && item.code ? item.code : item.type;
    return componentStore.isChildAllowed(options.element().type, childType);
  };

  const handleDrop = (targetSlot: string) => (item: IDragTargetItem, monitor: any) => {
    if (monitor.didDrop()) return;
    // 组合组件：快照子树 → 单个 Composite 元素（原子引用）
    if (item.type === 'Composite' && item.definition) {
      const { tree, component } = materializeComposite(item.definition, item.name);
      editorStore.addSubTree({ parentId: options.element().id, targetSlot, tree, component });
      return;
    }
    const { config, events, methods = [] }: any = resolveComponentConfig(item.type) || {};
    editorStore.addChildElements({
      type: item.type,
      name: item.name,
      parentId: options.element().id,
      id: item.id,
      config,
      events,
      methods,
      api: {},
      elements: [],
      targetSlot,
    });
  };

  const collectState = (monitor: any) => ({
    isOver: monitor.isOver(),
    canDrop: monitor.canDrop(),
    dragItem: monitor.getItem() as IDragTargetItem | null,
  });

  // 在 setup 中预创建所有 drop refs（稳定引用，避免重复创建）
  const dropRefs: Record<string, any> = {};
  const dropStates: Record<string, any> = {};
  options.slots().forEach((slotDef) => {
    const [state, drop] = useDrop(() => ({
      accept: 'box',
      canDrop,
      drop: handleDrop(slotDef.name),
      collect: collectState,
    }));
    dropRefs[slotDef.name] = drop;
    dropStates[slotDef.name] = state;
  });

  // trailing drop ref：default 插槽末尾的拖入区域
  const [trailingState, trailingDrop] = useDrop(() => ({
    accept: 'box',
    canDrop,
    drop: handleDrop('default'),
    collect: collectState,
  }));

  return { dropRefs, dropStates, trailingDrop, trailingState };
}
