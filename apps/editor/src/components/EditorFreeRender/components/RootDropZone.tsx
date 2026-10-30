import { defineComponent } from 'vue';
import type { IDragTargetItem } from '@free-code/types';
import { resolveComponentConfig } from '@free-code/components';
import { useEditorStore } from '@free-code/store';
import { useDrop } from 'vue3-dnd';
import { materializeComposite } from '@/utils/composite';
import DropZoneSlot from '../DropZoneSlot';

/**
 * 根级拖放区。
 * - 空页面：整块空状态（图标 + 文案 + 引导）；
 * - 页面已有元素时（`trailing`）：根级末尾的追加位，空闲不占位，拖拽时露一条插入分隔线。
 */
export default defineComponent({
  name: 'EditorRootDropZone',
  props: {
    /** 追加模式：接在已有根级元素之后 */
    trailing: { type: Boolean, default: false },
  },
  setup(props) {
    const editorStore = useEditorStore();
    const [state, drop] = useDrop(() => ({
      accept: 'box',
      canDrop: () => !editorStore.isPreview,
      drop: (item: IDragTargetItem, monitor) => {
        if (monitor.didDrop()) return;
        // 组合组件：根级拖入（无 parentId → addSubTree 推入根 elements）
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
        canDrop: monitor.canDrop(),
        dragItem: monitor.getItem() as IDragTargetItem | null,
      }),
    }));

    return () => {
      if (props.trailing) {
        // 页面已有内容：根级末尾保留一条窄插入区（与插槽窄条同一套观感）
        return (
          <div ref={drop} style={{ height: '44px', flex: '0 0 auto' }}>
            <DropZoneSlot
              hasChildren
              dragging={Boolean(state.value?.dragItem)}
              slotKind="root"
              minHeight="44px"
              dragName={state.value?.dragItem?.name}
              isOver={state.value?.isOver}
              canDrop={state.value?.canDrop}
              parentLabel="页面 › 根级"
            />
          </div>
        );
      }
      return (
        <div ref={drop} style={{ minHeight: '600px' }}>
          <DropZoneSlot
            large
            hint="从左侧「组件仓库」拖拽组件到这里"
            placeholder="拖入组件到页面"
            minHeight="600px"
            dragName={state.value?.dragItem?.name}
            isOver={state.value?.isOver}
            canDrop={state.value?.canDrop}
            slotKind="root"
            parentLabel="页面"
          />
        </div>
      );
    };
  },
});
