import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { ElSegmented, ElFormItem } from 'element-plus';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: { ...BaseComponent.props },
  setup(props) {
    return () => {
      const { id, type, config } = props;
      const { formItem, options = [], ...rest } = config.props || {};
      return (
        <ElFormItem {...formItem} style={config?.style} data-id={id} data-type={type}>
          <ElSegmented options={options} {...rest} />
        </ElFormItem>
      );
    };
  },
});
