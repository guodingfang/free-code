import { defineComponent } from 'vue';
import ArrowRight from '~icons/lucide/arrow-right';
import {
  panelActionClass,
  panelBodyClass,
  panelCardClass,
  panelDescClass,
  panelHeaderClass,
  panelTitleClass,
} from '../styles';

/**
 * 看板面板壳：标题 + 可选描述 + 右上角动作（插槽优先，其次文字动作）+ 内容。
 * 五块内容共用一套卡片语言，避免每块自己拼边框和内边距。
 */
export default defineComponent({
  name: 'DashboardPanelCard',
  props: {
    title: { type: String, required: true },
    desc: { type: String, default: '' },
    /** 右上角文字动作；需要更复杂的动作（如分段控件）时改用 action 插槽 */
    actionText: { type: String, default: '' },
  },
  emits: ['action'],
  setup(props, { slots, emit }) {
    return () => (
      <section class={panelCardClass}>
        <header class={panelHeaderClass}>
          <div class="min-w-0">
            <h3 class={panelTitleClass}>{props.title}</h3>
            {props.desc ? <p class={panelDescClass}>{props.desc}</p> : null}
          </div>
          {slots.action ? (
            slots.action()
          ) : props.actionText ? (
            <button type="button" class={panelActionClass} onClick={() => emit('action')}>
              {props.actionText}
              <ArrowRight class="size-3.5" />
            </button>
          ) : null}
        </header>
        <div class={panelBodyClass}>{slots.default?.()}</div>
      </section>
    );
  },
});
