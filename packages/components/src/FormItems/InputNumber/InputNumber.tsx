import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { ElFormItem, ElInputNumber } from 'element-plus';
import { useFieldValue } from '../useFieldValue';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: {
    ...BaseComponent.props,
  },
  setup(props, { slots }) {
    const { id, type, config } = props;
    const model = useFieldValue(config);
    return () => (
      <ElFormItem {...config.props.formItem} style={config?.style} data-id={id} data-type={type}>
        <ElInputNumber {...config.props.formWrap} v-model={model} />
      </ElFormItem>
    );
  },
});
