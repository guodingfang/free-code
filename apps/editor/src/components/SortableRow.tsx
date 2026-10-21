import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { useDrag, useDrop } from 'vue3-dnd';
import { css } from '@emotion/css';
import { GripVertical } from '@free-code/icons';

const dragHandle = css({
  display: 'inline-flex',
  alignItems: 'center',
  flexShrink: 0,
  color: 'var(--foreground-color-secondary)',
  cursor: 'grab',
  opacity: '.7',
  transition: 'opacity .15s, color .15s',
  '&:hover': { opacity: 1, color: 'var(--foreground-color)' },
  '&:active': { cursor: 'grabbing' },
});

/**
 * 可拖拽排序的列表行外壳：drag 把手经默认插槽 scope.drag 交给父级，drop 落在整行。
 * 与 EventConfig 的动作行排序同模式；type 需在同一列表内唯一（如 'PAGE_API' / 'PAGE_VAR'），
 * 避免左侧面板多个列表同时存在时跨列表误触发。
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
  },
  setup(props, { slots }) {
    const [collect, drag] = useDrag(() => ({
      type: props.type,
      canDrag: () => props.draggable,
      item: () => ({ index: props.index }),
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
    const attachDrop = (element: any) => drop(element);
    return () => (
      <div ref={attachDrop} style={{ opacity: collect.value.isDragging ? 0.4 : 1 }}>
        {slots.default?.({ drag })}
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
