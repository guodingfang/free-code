import { defineComponent } from 'vue';
import Inbox from '~icons/lucide/inbox';

/**
 * 统一空状态：图标 + 一行说明 +（可选）操作。
 * 视觉对齐 vxe 表格的 EmptyIndicator，用于弹窗/面板这类没有表格承载的场合，避免与 EP 默认插图风格割裂。
 */
const wrapperClass = 'flex flex-col items-center justify-center gap-2 px-4 py-8 text-center';
const iconClass = 'size-7 text-foreground-secondary opacity-40';
const textClass = 'text-xs leading-4.5 text-foreground-secondary';
const actionClass = 'mt-1';

export default defineComponent({
  name: 'EmptyState',
  props: {
    description: { type: String, required: true },
    hint: { type: String, default: '' },
  },
  setup(props, { slots }) {
    return () => (
      <div class={wrapperClass}>
        <Inbox class={iconClass} aria-hidden="true" />
        <span class={textClass}>{props.description}</span>
        {props.hint ? <span class={textClass}>{props.hint}</span> : null}
        {slots.action ? <div class={actionClass}>{slots.action()}</div> : null}
      </div>
    );
  },
});
