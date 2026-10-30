import { computed, defineComponent } from 'vue';
import type { PropType } from 'vue';
import DropZoneSlot from '../DropZoneSlot';
import type { DropSlotKind } from '../DropZoneSlot';

/**
 * 插槽末尾的拖入区：drop 连接器由 useDropTargets 预创建后传入。
 *
 * 尺寸全部由 `dropZoneStyle` 决定（最小高度，不写死高度），这里只负责把状态透传给 DropZoneSlot：
 * 有没有内容、拖拽是否进行中、嵌套深度（做左缩进）、插槽类型（决定图标）。
 */
export default defineComponent({
  name: 'EditorSlotDropZone',
  props: {
    dropRef: { type: [Function, Object] as PropType<any>, required: true },
    slotName: { type: String, default: undefined },
    style: { type: Object as PropType<Record<string, any>>, required: true },
    placeholder: { type: String, required: true },
    dragName: { type: String, default: undefined },
    isOver: { type: Boolean, default: false },
    canDrop: { type: Boolean, default: false },
    parentLabel: { type: String, required: true },
    /** 插槽里是否已有子元素 */
    hasChildren: { type: Boolean, default: false },
    /** 是否有拖拽正在进行（不要求悬停在本区） */
    dragging: { type: Boolean, default: false },
    /** 插槽类型：决定图标 */
    slotKind: { type: String as PropType<DropSlotKind>, default: 'other' },
    /** 嵌套深度：0 是根级元素，往里每层 +1 */
    depth: { type: Number, default: 0 },
  },
  setup(props) {
    const innerMinHeight = computed(() => {
      const declared = props.style.minHeight;
      return typeof declared === 'string' ? declared : '100%';
    });

    return () => (
      <div ref={props.dropRef} data-slot={props.slotName} style={props.style}>
        <DropZoneSlot
          placeholder={props.placeholder}
          minHeight={innerMinHeight.value}
          dragName={props.dragName}
          isOver={props.isOver}
          canDrop={props.canDrop}
          parentLabel={props.parentLabel}
          hasChildren={props.hasChildren}
          dragging={props.dragging}
          slotKind={props.slotKind}
          depth={props.depth}
        />
      </div>
    );
  },
});
