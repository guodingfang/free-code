import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { ElCheckbox, ElCheckboxGroup, ElFormItem } from 'element-plus';
import { useFieldValue } from '../useFieldValue';

export default defineComponent<ComponentType & { componentRef: any; onChange?: Function }>({
  props: { ...BaseComponent.props, onChange: Function },
  setup(props) {
    const model = useFieldValue(() => props.config);
    return () => {
      const { id, type, config } = props;
      const { formItem, options = [], ...rest } = config.props || {};
      return (
        <ElFormItem {...formItem} style={config?.style} data-id={id} data-type={type}>
          <ElCheckboxGroup {...rest} v-model={model.value} onChange={(value: any) => props.onChange?.(value)}>
            {options.map((option: any) => (
              <ElCheckbox key={option.value} value={option.value} disabled={option.disabled}>
                {option.label}
              </ElCheckbox>
            ))}
          </ElCheckboxGroup>
        </ElFormItem>
      );
    };
  },
});
