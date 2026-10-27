import { defineComponent } from 'vue';
import type { IDragTargetItem } from '@free-code/types';
import { resolveComponentConfig } from '@free-code/components';
import { useEditorStore } from '@free-code/store';
import { useDrop } from 'vue3-dnd';
import { materializeComposite } from '@/utils/composite';
import DropZoneSlot from '../DropZoneSlot';

/** 根级空状态拖放区 —— elements 为空时提供拖入新增区域 */
export default defineComponent({
  name: 'EditorRootDropZone',
  setup() {
    const editorStore = useEditorStore();
    const [state, drop] = useDrop(() => ({
      accept: 'box',
      canDrop: () => !editorStore.isPreview,
      drop: (item: IDragTargetItem, monitor) => {
        if (monitor.didDrop()) return;
        // ===== 组合组件：根级拖入（无 parentId → addSubTree 推入根 elements） =====
        if (item.type === 'Composite' && item.definition) {
          const { tree, component } = materializeComposite(item.definition, item.name);
          editorStore.addSubTree({ parentId: undefined, targetSlot: 'default', tree, component });
          return;
        }
        const { config, events, methods = [] }: any = resolveComponentConfig(item.type) || {};
        editorStore.addElement({
          type: item.type,
          name: item.name,
          id: item.id,
          config,
          events,
          methods,
          api: {},
          elements: [],
        });
      },
      collect: (monitor) => ({
        isOver: monitor.isOver(),
        dragItem: monitor.getItem() as IDragTargetItem | null,
      }),
    }));

    return () => (
      <div ref={drop} style={{ minHeight: '600px' }}>
        <DropZoneSlot
          placeholder="拖入组件到页面"
          minHeight="600px"
          dragName={state.value?.dragItem?.name}
          isOver={state.value?.isOver}
          parentLabel="页面"
        />
      </div>
    );
  },
});
