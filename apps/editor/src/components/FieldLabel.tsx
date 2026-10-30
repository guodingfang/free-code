import { defineComponent } from 'vue';
import { ElIcon, ElTooltip } from 'element-plus';
import { InfoFilled } from '@element-plus/icons-vue';
import { fieldHelpPopperClass } from '@/views/editor/styles/editorUi';

/**
 * 属性面板字段标签：label 文本 + 可选帮助图标。
 *
 * `help` 来自 Schema attrs，悬浮图标时用 tooltip 展示完整说明；
 * 说明文字通常较长（含示例结构），popper 宽度与换行在 element-plus-skin.css 里约束。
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
