import { defineComponent } from 'vue';
import { cardBodyClass, cardClass, cardHeadClass, cardHintClass, cardTitleClass } from '../styles';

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
