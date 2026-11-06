import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { ElCheckbox, ElCheckboxGroup, ElFormItem } from 'element-plus';
import { useFieldValue } from '../useFieldValue';

export default defineComponent<ComponentType & { componentRef: any; onChange?: (...args: any[]) => any }>({
  props: { ...BaseComponent.props, onChange: Function },
  setup(props) {
    const model = useFieldValue(() => props.config);
    return () => {
      const { id, type, config } = props;
      // border 是单个复选框的样式，ElCheckboxGroup 不认，要传给每个 ElCheckbox
      const { formItem, options: staticOptions, data, border, ...rest } = config.props || {};
      // 选项来源与 Select 一致：数据面板注入的 data 优先，回退静态 options
      const options = Array.isArray(data) ? data : Array.isArray(staticOptions) ? staticOptions : [];
      return (
        <ElFormItem {...formItem} style={config?.style} data-id={id} data-type={type}>
          <ElCheckboxGroup {...rest} v-model={model.value} onChange={(value: any) => props.onChange?.(value)}>
            {options.map((option: any) => (
              <ElCheckbox key={option.value} value={option.value} disabled={option.disabled} border={border}>
                {option.label}
              </ElCheckbox>
            ))}
          </ElCheckboxGroup>
        </ElFormItem>
      );
    };
  },
});
