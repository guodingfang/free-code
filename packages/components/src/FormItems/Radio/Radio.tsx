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
      // 选项来源与 Select 一致：数据面板注入的 data（resolveConfig 已执行转换管道，
      // 建议用「下拉选项 value/label」预设把数据投影成 { value, label }）优先，
      // 回退到配置里的静态 options，最后为空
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
