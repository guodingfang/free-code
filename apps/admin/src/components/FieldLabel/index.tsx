import { defineComponent } from 'vue';
import { ElIcon, ElTooltip } from 'element-plus';
import { InfoFilled } from '@element-plus/icons-vue';

/**
 * 表单标签 + 帮助图标：说明文字挪到悬停提示里，避免每个字段下面挂一行小字。
 */
export default defineComponent({
  name: 'AdminFieldLabel',
  props: {
    label: { type: String, required: true },
    required: { type: Boolean, default: false },
    help: { type: String, default: '' },
  },
  setup(props) {
    return () => (
      <span class="inline-flex min-w-0 items-center gap-1 text-xs leading-4 text-foreground-secondary">
        <span class="min-w-0 truncate">{props.label}</span>
        {props.required ? <span class="text-danger">*</span> : null}
        {props.help ? (
          <ElTooltip
            content={props.help}
            placement="top"
            effect="dark"
            popper-class="admin-field-help-popper"
            showAfter={120}
          >
            <span
              class="inline-flex shrink-0 cursor-help items-center text-foreground-disabled transition-colors hover:text-foreground-secondary"
              aria-label={props.help}
              tabindex={0}
            >
              <ElIcon size={12}>
                <InfoFilled />
              </ElIcon>
            </span>
          </ElTooltip>
        ) : null}
      </span>
    );
  },
});
