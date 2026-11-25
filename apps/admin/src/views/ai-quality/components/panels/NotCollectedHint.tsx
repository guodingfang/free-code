import { defineComponent } from 'vue';
import Info from '~icons/lucide/info';

const NotCollectedHint = defineComponent({
  name: 'AiQualityNotCollectedHint',
  props: { text: { type: String, required: true } },
  setup(props) {
    return () => (
      <p class="mt-2 flex items-start gap-1.5 text-[11px] leading-4 text-foreground-disabled">
        <Info class="mt-0.5 size-3.5 shrink-0" />
        {props.text}
      </p>
    );
  },
});

export default NotCollectedHint;
