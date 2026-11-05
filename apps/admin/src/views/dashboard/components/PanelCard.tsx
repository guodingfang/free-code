import { defineComponent, h } from 'vue';
import type { PropType } from 'vue';
import ArrowRight from '~icons/lucide/arrow-right';
import {
  panelActionClass,
  panelBodyClass,
  panelCardClass,
  panelDescClass,
  panelHeaderClass,
  panelHeaderMainClass,
  panelIconClass,
  panelTitleClass,
} from '../styles';

/**
 * 看板面板壳：图标 + 标题 + 可选描述 + 右上角动作（插槽优先，其次文字动作）+ 内容。
 * 五块内容共用一套卡片语言，避免每块自己拼边框和内边距。
 */
export default defineComponent({
  name: 'DashboardPanelCard',
  props: {
    title: { type: String, required: true },
    desc: { type: String, default: '' },
    /** 标题左侧的小图标，与页头图标块同一套主色语言 */
    icon: { type: [Object, Function] as PropType<any>, default: null },
    /** 右上角文字动作；需要更复杂的动作（如分段控件）时改用 action 插槽 */
    actionText: { type: String, default: '' },
  },
  emits: ['action'],
  setup(props, { slots, emit }) {
    return () => (
      <section class={panelCardClass}>
        <header class={panelHeaderClass}>
          <div class={panelHeaderMainClass}>
            {props.icon ? <span class={panelIconClass}>{h(props.icon, { class: 'size-4' })}</span> : null}
            <div class="min-w-0">
              <h3 class={panelTitleClass}>{props.title}</h3>
              {props.desc ? <p class={panelDescClass}>{props.desc}</p> : null}
            </div>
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
