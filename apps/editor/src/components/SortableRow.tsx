import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { useDrag, useDrop } from 'vue3-dnd';
import { GripVertical } from '@free-code/icons';

const dragHandle =
  'inline-flex items-center shrink-0 text-foreground-secondary cursor-grab opacity-70 transition-[opacity,color] duration-150 hover:opacity-100 hover:text-foreground active:cursor-grabbing';

/**
 * 可拖拽排序行：把手经 `scope.drag` 给父级，drop 落整行；type 需同列表内唯一。
 */
export const SortableRow = defineComponent({
  name: 'SortableRow',
  props: {
    /** 拖拽类型：同一列表内唯一 */
    type: { type: String, required: true },
    index: { type: Number, required: true },
    /** 是否可拖（多选模式下禁用，避免与勾选冲突） */
    draggable: { type: Boolean, default: false },
    onReorder: { type: Function as PropType<(from: number, to: number) => void>, required: true },
    /**
     * 拖拽开始时回调一次（用于记一条历史）。
     * 撤销快照必须挂在这里，不能挂在 onReorder 上：hover 型拖拽每穿越一行就调一次 onReorder。
     */
    onDragStart: { type: Function as PropType<() => void>, default: undefined },
  },
  setup(props, { slots }) {
    // preview 连接到整行：握把只负责「起拖」，拖拽图像是整行（否则只有一个小握把跟着鼠标）
    const [collect, drag, preview] = useDrag(() => ({
      type: props.type,
      canDrag: () => props.draggable,
      item: () => {
        props.onDragStart?.();
        return { index: props.index };
      },
      collect: (monitor) => ({ isDragging: monitor.isDragging() }),
    }));
    const [, drop] = useDrop(() => ({
      accept: props.type,
      hover: (item: { index: number }) => {
        if (item.index !== props.index) {
          props.onReorder(item.index, props.index);
          item.index = props.index;
        }
      },
    }));
    // 同一节点既是落点也是拖拽预览；只在节点真正变化时连接，
    // 每次渲染都重连 preview 会让拖拽图像反复重建（表现为闪）。
    let attachedRow: any = null;
    const attachRow = (element: any) => {
      if (!element || element === attachedRow) return;
      attachedRow = element;
      drop(element);
      preview(element);
    };
    return () => (
      <div ref={attachRow} style={{ opacity: collect.value.isDragging ? 0.4 : 1 }}>
        {slots.default?.({ drag, isDragging: collect.value.isDragging })}
      </div>
    );
  },
});

/** 拖拽把手：仅普通模式显示（多选模式下由父级隐藏），配合 SortableRow 使用 */
export const DragHandle = (props: { drag: (element: any) => void }) => (
  <span ref={(element: any) => element && props.drag(element)} class={dragHandle} aria-hidden="true" title="拖拽排序">
    <GripVertical size={14} />
  </span>
);
