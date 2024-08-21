import { defineComponent } from 'vue';
import { ElEmpty } from 'element-plus';
import type { EmptyProps } from 'element-plus';

// interface Props extends EmptyProps {}

export default defineComponent<Partial<EmptyProps>>({
  props: {
    ...ElEmpty.props,
  },
  setup(props, { slots }) {
    return () => {
      return <ElEmpty {...props} v-slots={slots} />;
    };
  },
});
