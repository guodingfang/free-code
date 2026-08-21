import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { ElTimePicker, ElFormItem } from 'element-plus';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: { ...BaseComponent.props },
  setup(props) {
    return () => {
      const { id, type, config } = props;
      const { formItem, ...rest } = config.props || {};
      return (
        <ElFormItem {...formItem} style={config?.style} data-id={id} data-type={type}>
          <ElTimePicker is-range {...rest} />
        </ElFormItem>
      );
    };
  },
});
