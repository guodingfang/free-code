import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { ElButton, ElForm, ElFormItem } from 'element-plus';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: { ...BaseComponent.props },
  setup(props, { slots }) {
    const { id, type, componentRef, config } = props;

    return () => {
      const { searchText = '查询', resetText = '重置', ...formProps } = config.props || {};

      return (
        <div ref={componentRef} style={config?.style} data-id={id} data-type={type}>
          <ElForm inline {...formProps}>
            {slots?.default?.()}
            <ElFormItem>
              <ElButton type="primary">{searchText}</ElButton>
              {resetText ? <ElButton>{resetText}</ElButton> : null}
            </ElFormItem>
          </ElForm>
        </div>
      );
    };
  },
});
