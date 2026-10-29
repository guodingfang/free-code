import { defineComponent, type PropType } from 'vue';
import { Sparkles } from '@free-code/icons';
import { diagnoseButtonClass } from './styles';

/** 体检页签里的 AI 诊断入口：只负责外观与点击，具体打开什么由编辑器决定 */
export default defineComponent({
  name: 'PageInspectorDiagnoseButton',
  props: {
    label: {
      type: String,
      default: 'AI 诊断',
    },
    disabled: {
      type: Boolean,
      default: false,
    },
    onClick: {
      type: Function as PropType<(event: MouseEvent) => void>,
      default: undefined,
    },
  },
  setup(props) {
    return () => (
      <button
        type="button"
        class={diagnoseButtonClass}
        disabled={props.disabled}
        onClick={(event: MouseEvent) => props.onClick?.(event)}
      >
        <Sparkles size={13} />
        <span>{props.label}</span>
      </button>
    );
  },
});
