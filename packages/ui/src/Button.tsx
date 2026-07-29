import { defineComponent } from 'vue';
import { ElButton } from 'element-plus';
import type { ButtonInstance } from 'element-plus';

export const PrimaryButton = defineComponent<Partial<ButtonInstance['$props']>>({
  props: {
    ...ElButton.props,
  },
  setup(props, { slots }) {
    return () => {
      return <ElButton {...props} type="primary" v-slots={slots} />;
    };
  },
});
