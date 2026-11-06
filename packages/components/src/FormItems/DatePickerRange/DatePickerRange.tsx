import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { readPopperClass, useThemePopperClass } from '../../Abstract/useThemePopperClass';
import { ElDatePicker, ElFormItem } from 'element-plus';
import { useFieldValue } from '../useFieldValue';

export default defineComponent<ComponentType & { componentRef: any; onChange?: (...args: any[]) => any }>({
  props: {
    ...BaseComponent.props,
    onChange: Function,
  },
  setup(props) {
    const model = useFieldValue(() => props.config);
    // 日期面板 teleport 到 body，需要带上主题作用域 class 才能拿到样式集的变量
    const popperClass = useThemePopperClass(() => readPopperClass(props.config?.props?.formWrap));
    return () => {
      const { id, type, config } = props;
      return (
        <ElFormItem {...config.props.formItem} style={config?.style} data-id={id} data-type={type}>
          <ElDatePicker
            type="daterange"
            {...config.props.formWrap}
            popperClass={popperClass()}
            v-model={model.value}
            onChange={(value: any) => props.onChange?.(value)}
          />
        </ElFormItem>
      );
    };
  },
});
