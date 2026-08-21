import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { ElFormItem, ElInput } from 'element-plus';
import { useFieldValue } from '../useFieldValue';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: {
    ...BaseComponent.props,
  },
  setup(props) {
    const model = useFieldValue(() => props.config);
    console.log('🚀 ~ model:', model);
    return () => {
      const { id, type, config } = props;
      return (
        <ElFormItem {...config.props.formItem} style={config?.style} data-id={id} data-type={type}>
          <ElInput {...config.props.formWrap} v-model={model.value} />
        </ElFormItem>
      );
    };
  },
});
