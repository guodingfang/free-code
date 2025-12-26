import { defineComponent } from 'vue';
import type { ComponentType } from '@/packages/types';
import { BaseComponent } from '@/packages/Abstract';
import { ElDatePicker, ElFormItem } from 'element-plus';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: {
    ...BaseComponent.props,
  },
  setup(props, { slots }) {
    const { id, type, config } = props;
    return () => (
      <ElFormItem {...config.props.formItem} style={config?.style} data-id={id} data-type={type}>
        <ElDatePicker />
      </ElFormItem>
    );
  },
});
