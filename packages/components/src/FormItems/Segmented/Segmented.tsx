import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { ElSegmented, ElFormItem } from 'element-plus';
import { useFieldValue } from '../useFieldValue';

export default defineComponent<ComponentType & { componentRef: any; onChange?: (...args: any[]) => any }>({
  props: { ...BaseComponent.props, onChange: Function },
  setup(props) {
    const model = useFieldValue(() => props.config);
    return () => {
      const { id, type, config } = props;
      // 选项来源与 Select 一致：数据面板注入的 data 优先，回退静态 options
      const { formItem, options: staticOptions, data, ...rest } = config.props || {};
      const options = Array.isArray(data) ? data : Array.isArray(staticOptions) ? staticOptions : [];
      return (
        <ElFormItem {...formItem} style={config?.style} data-id={id} data-type={type}>
          <ElSegmented
            options={options}
            {...rest}
            v-model={model.value}
            onChange={(value: any) => props.onChange?.(value)}
          />
        </ElFormItem>
      );
    };
  },
});
