import { computed, defineComponent, onMounted, ref } from 'vue';
import type { PropType } from 'vue';
import DropZoneSlot from '../DropZoneSlot';
import type { DropSlotKind } from '../DropZoneSlot';

/**
 * 插槽末尾拖入区；drop 连接器由 useDropTargets 预创建，尺寸由 `dropZoneStyle` 决定。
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
    /** 画布内是否有任意拖拽（决定 flex / grid 容器里的追加条何时显示） */
    dragActive: { type: Boolean, default: false },
    /** 该组件声明的追加区是 inline 布局（Grid / SearchForm 的格子），不参与隐藏 */
    inline: { type: Boolean, default: false },
    /** 插槽类型：决定图标 */
    slotKind: { type: String as PropType<DropSlotKind>, default: 'other' },
    /** 嵌套深度：0 是根级元素，往里每层 +1 */
    depth: { type: Number, default: 0 },
  },
  setup(props) {
    const wrapperRef = ref<HTMLElement | null>(null);
    /** 父级是不是 flex / grid：这类容器里在流内的追加条会把布局撑歪，只有拖拽时才显示 */
    const parentIsFlex = ref<boolean | null>(null);

    const detectParent = () => {
      const parent = wrapperRef.value?.parentElement;
      if (!parent) return;
      const display = getComputedStyle(parent).display;
      const flexLike = display.includes('flex') || display.includes('grid');
      if (parentIsFlex.value !== flexLike) parentIsFlex.value = flexLike;
    };

    onMounted(detectParent);

    const innerMinHeight = computed(() => {
      const declared = props.style.minHeight;
      return typeof declared === 'string' ? declared : '100%';
    });

    /** 已填充、非 inline 的插槽：父级是 flex / grid 时，空闲态不渲染追加条，拖拽时才出现 */
    const hideIdle = computed(
      () => props.hasChildren && !props.inline && !props.dragActive && parentIsFlex.value !== false,
    );

    const attachRef = (element: any) => {
      wrapperRef.value = element;
      if (typeof props.dropRef === 'function') props.dropRef(element);
      else if (props.dropRef && typeof props.dropRef === 'object') props.dropRef.value = element;
    };

    return () => (
      <div
        ref={attachRef}
        data-slot={props.slotName}
        style={hideIdle.value ? { ...props.style, display: 'none' } : props.style}
      >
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
