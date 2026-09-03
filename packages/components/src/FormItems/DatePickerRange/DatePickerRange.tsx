import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { ElDatePicker, ElFormItem } from 'element-plus';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: {
    ...BaseComponent.props,
  },
  setup(props) {
    return () => {
      const { id, type, config } = props;
      return (
        <ElFormItem {...config.props.formItem} style={config?.style} data-id={id} data-type={type}>
          <ElDatePicker type="daterange" {...config.props.formWrap} />
        </ElFormItem>
      );
    };
  },
});
