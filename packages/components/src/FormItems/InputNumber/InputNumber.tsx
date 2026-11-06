import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { ElFormItem, ElInputNumber } from 'element-plus';
import { useFieldValue } from '../useFieldValue';

export default defineComponent<ComponentType & { componentRef: any; onChange?: (...args: any[]) => any }>({
  props: {
    ...BaseComponent.props,
    onChange: Function,
  },
  setup(props) {
    const model = useFieldValue(() => props.config);
    return () => {
      const { id, type, config } = props;
      return (
        <ElFormItem {...config.props.formItem} style={config?.style} data-id={id} data-type={type}>
          <ElInputNumber
            {...config.props.formWrap}
            v-model={model.value}
            onChange={(value: any) => props.onChange?.(value)}
          />
        </ElFormItem>
      );
    };
  },
});
