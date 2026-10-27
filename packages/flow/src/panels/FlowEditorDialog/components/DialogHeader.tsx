import { defineComponent, h } from 'vue';
import type { PropType } from 'vue';
import type { FlowMode } from '../../../types';
import { MODE_META } from '../constants';
import { headerContent, headerDesc, headerIcon, headerText, headerTitle } from '../styles';

/** 弹窗标题：模式图标 + 标题 + 一句说明 */
export default defineComponent({
  name: 'FlowDialogHeader',
  props: {
    mode: { type: String as PropType<FlowMode>, required: true },
  },
  setup(props) {
    return () => {
      const meta = MODE_META[props.mode];
      return (
        <div class={headerContent}>
          <span class={headerIcon}>{h(meta.icon, { size: 17, strokeWidth: 1.9 })}</span>
          <div class={headerText}>
            <div class={headerTitle}>{meta.title}</div>
            <div class={headerDesc}>{meta.description}</div>
          </div>
        </div>
      );
    };
  },
});
