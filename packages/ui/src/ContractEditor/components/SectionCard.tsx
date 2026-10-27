import { defineComponent } from 'vue';
import { cardBodyClass, cardClass, cardHeadClass, cardHintClass, cardTitleClass } from '../styles';

/** 契约区块卡片：次级面标题条 + 表面色内容区 */
export default defineComponent({
  name: 'ContractSectionCard',
  props: {
    title: { type: String, required: true },
  },
  setup(props, { slots }) {
    return () => (
      <section class={cardClass}>
        <div class={cardHeadClass}>
          <span class={cardTitleClass}>{props.title}</span>
          <span class={cardHintClass}>{slots.hint?.()}</span>
          {slots.extra?.()}
        </div>
        <div class={cardBodyClass}>{slots.default?.()}</div>
      </section>
    );
  },
});
