import { defineComponent } from 'vue';
import { ElButton } from 'element-plus';
import { css } from '@emotion/css';
import type { ButtonInstance } from 'element-plus';

export const PrimaryButton = defineComponent<Partial<ButtonInstance['$props']>>({
  props: {
    ...ElButton.props,
    type: {
      type: String,
      default: '',
    },
  },
  setup(props, { slots }) {
    return () => {
      return (
        <div>
          <ElButton {...props} type={props.type} v-slots={slots} />
        </div>
      );
    };
  },
});
