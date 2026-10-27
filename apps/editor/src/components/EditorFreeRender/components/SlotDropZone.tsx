import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import DropZoneSlot from '../DropZoneSlot';

/** 插槽末尾的拖入区：drop 连接器由 useDropTargets 预创建后传入 */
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
  },
  setup(props) {
    return () => (
      <div ref={props.dropRef} data-slot={props.slotName} style={props.style}>
        <DropZoneSlot
          placeholder={props.placeholder}
          minHeight={props.style.height}
          dragName={props.dragName}
          isOver={props.isOver}
          canDrop={props.canDrop}
          parentLabel={props.parentLabel}
        />
      </div>
    );
  },
});
