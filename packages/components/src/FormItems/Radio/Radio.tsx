import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { ElRadio, ElRadioButton, ElRadioGroup, ElFormItem } from 'element-plus';
import { useFieldValue } from '../useFieldValue';

export default defineComponent<ComponentType & { componentRef: any; onChange?: (...args: any[]) => any }>({
  props: { ...BaseComponent.props, onChange: Function },
  setup(props) {
    const model = useFieldValue(() => props.config);
    return () => {
      const { id, type, config } = props;
      // data 是数据面板注入的原始列表，不能跟着 {...rest} 落到 ElRadioGroup 的 DOM 上
      const { formItem, options: staticOptions, button, data, ...rest } = config.props || {};
      // 选项来源同 Select：data 优先（建议投影成 { value, label }），回退静态 options。
      const options = Array.isArray(data) ? data : Array.isArray(staticOptions) ? staticOptions : [];
      return (
        <ElFormItem {...formItem} style={config?.style} data-id={id} data-type={type}>
          <ElRadioGroup {...rest} v-model={model.value} onChange={(value: any) => props.onChange?.(value)}>
            {options.map((option: any) =>
              button ? (
                <ElRadioButton key={option.value} value={option.value} disabled={option.disabled}>
                  {option.label}
                </ElRadioButton>
              ) : (
                <ElRadio key={option.value} value={option.value} disabled={option.disabled}>
                  {option.label}
                </ElRadio>
              ),
            )}
          </ElRadioGroup>
        </ElFormItem>
      );
    };
  },
});
