import { defineComponent, h } from 'vue';
import type { Component, PropType } from 'vue';
import { ElTooltip } from 'element-plus';
import { iconButton } from '../styles';

/** 工具栏图标按钮（带 tooltip） */
export default defineComponent({
  name: 'ToolbarIconButton',
  props: {
    icon: { type: Object as PropType<Component>, required: true },
    label: { type: String, required: true },
    disabled: { type: Boolean, default: false },
    onClick: { type: Function as PropType<() => void>, required: true },
  },
  setup(props) {
    return () => (
      <ElTooltip content={props.label} placement="bottom" showAfter={200}>
        <button
          type="button"
          class={iconButton}
          aria-label={props.label}
          disabled={props.disabled}
          onClick={props.onClick}
        >
          {h(props.icon, { size: 15, strokeWidth: 1.9 })}
        </button>
      </ElTooltip>
    );
  },
});
