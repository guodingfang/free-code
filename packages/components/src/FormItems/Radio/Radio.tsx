import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { ElRadio, ElRadioGroup, ElFormItem } from 'element-plus';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: { ...BaseComponent.props },
  setup(props) {
    return () => {
      const { id, type, config } = props;
      const { formItem, options = [], ...rest } = config.props || {};
      return (
        <ElFormItem {...formItem} style={config?.style} data-id={id} data-type={type}>
          <ElRadioGroup {...rest}>
            {options.map((op: any) => (
              <ElRadio key={op.value} value={op.value} disabled={op.disabled}>
                {op.label}
              </ElRadio>
            ))}
          </ElRadioGroup>
        </ElFormItem>
      );
    };
  },
});
