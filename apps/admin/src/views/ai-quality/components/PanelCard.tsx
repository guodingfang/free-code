import { defineComponent, h } from 'vue';
import type { PropType } from 'vue';
import ConceptHint from './ConceptHint';
import {
  panelBodyClass,
  panelCardClass,
  panelDescClass,
  panelHeaderClass,
  panelHeaderMainClass,
  panelIconClass,
  panelTitleClass,
} from '../styles';

/**
 * 面板壳：图标 + 标题 + 描述 + 右上动作 + 内容。
 */
export default defineComponent({
  name: 'AiQualityPanelCard',
  props: {
    title: { type: String, required: true },
    desc: { type: String, default: '' },
    /** 标题旁的术语说明，悬停时展示 */
    titleHint: { type: String, default: '' },
    icon: { type: [Object, Function] as PropType<any>, default: null },
  },
  setup(props, { slots }) {
    return () => (
      <section class={panelCardClass}>
        <header class={panelHeaderClass}>
          <div class={panelHeaderMainClass}>
            {props.icon ? <span class={panelIconClass}>{h(props.icon, { class: 'size-4' })}</span> : null}
            <div class="min-w-0">
              <div class="flex min-w-0 items-center gap-1">
                <h3 class={panelTitleClass}>{props.title}</h3>
                {props.titleHint ? <ConceptHint content={props.titleHint} /> : null}
              </div>
              {props.desc ? <p class={panelDescClass}>{props.desc}</p> : null}
            </div>
          </div>
          {slots.action?.()}
        </header>
        <div class={panelBodyClass}>{slots.default?.()}</div>
      </section>
    );
  },
});
