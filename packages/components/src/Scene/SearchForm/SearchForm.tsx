import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { ElButton, ElForm, ElFormItem } from 'element-plus';
import { css } from '@emotion/css';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: { ...BaseComponent.props },
  setup(props, { slots }) {
    const { id, type, componentRef, config } = props;

    return () => {
      const { searchText = '查询', resetText = '重置', ...formProps } = config.props || {};

      return (
        <div ref={componentRef} style={config?.style} data-id={id} data-type={type}>
          <ElForm
            inline
            {...formProps}
            class={css({
              display: 'flex',
              gap: '12px',
              flexWrap: 'wrap',
              '.el-form-item': {
                margin: '0 !important',
                display: 'flex',
                alignItems: 'center',
              },
            })}
          >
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
