import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElIcon, ElTooltip } from 'element-plus';
import { InfoFilled } from '@element-plus/icons-vue';

/**
 * 术语说明图标：悬停或键盘聚焦时展示解释，内容同时作为 aria-label。
 */
export default defineComponent({
  name: 'AiQualityConceptHint',
  props: {
    content: { type: String, required: true },
    placement: { type: String as PropType<'top' | 'bottom' | 'left' | 'right'>, default: 'top' },
  },
  setup(props) {
    return () => (
      <ElTooltip
        content={props.content}
        placement={props.placement}
        effect="dark"
        popper-class="admin-field-help-popper"
        showAfter={120}
      >
        <span
          class="inline-flex shrink-0 cursor-help items-center text-foreground-disabled transition-colors hover:text-foreground-secondary"
          aria-label={props.content}
          tabindex={0}
        >
          <ElIcon size={12}>
            <InfoFilled />
          </ElIcon>
        </span>
      </ElTooltip>
    );
  },
});
