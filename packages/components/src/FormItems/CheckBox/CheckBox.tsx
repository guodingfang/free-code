import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { ElCheckbox, ElCheckboxGroup, ElFormItem } from 'element-plus';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: { ...BaseComponent.props },
  setup(props) {
    return () => {
      const { id, type, config } = props;
      const { formItem, options = [], ...rest } = config.props || {};
      return (
        <ElFormItem {...formItem} style={config?.style} data-id={id} data-type={type}>
          <ElCheckboxGroup {...rest}>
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
