import { defineComponent } from 'vue';
import { ElIcon, ElTooltip } from 'element-plus';
import { InfoFilled } from '@element-plus/icons-vue';
import { fieldHelpPopperClass } from '@/views/editor/styles/editorUi';

/**
 * 字段标签 + 帮助图标；tooltip 宽度与换行在 element-plus-skin.css 约束。
 */
export default defineComponent({
  name: 'FieldLabel',
  props: {
    label: { type: String, default: '' },
    help: { type: String, default: '' },
  },
  setup(props) {
    return () => (
      <span class="inline-flex items-center gap-1 min-w-0">
        {/* 标签列 84px，6 字以上会被省略，用 title 兜住完整文本 */}
        <span class="truncate" title={props.label}>
          {props.label}
        </span>
        {props.help ? (
          <ElTooltip content={props.help} placement="top" effect="dark" popper-class={fieldHelpPopperClass}>
            <span
              class="inline-flex items-center shrink-0 cursor-help text-foreground-disabled hover:text-foreground-secondary"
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
