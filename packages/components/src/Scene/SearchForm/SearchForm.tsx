import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { ElButton, ElForm, ElFormItem } from 'element-plus';
import { css } from '@emotion/css';

export default defineComponent<ComponentType & { componentRef: any; onSearch?: Function; onReset?: Function }>({
  props: { ...BaseComponent.props, onSearch: Function, onReset: Function },
  setup(props, { slots }) {
    return () => {
      const { id, type, componentRef, config } = props;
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
              <ElButton type="primary" onClick={() => props.onSearch?.()}>
                {searchText}
              </ElButton>
              {resetText ? <ElButton onClick={() => props.onReset?.()}>{resetText}</ElButton> : null}
            </ElFormItem>
          </ElForm>
        </div>
      );
    };
  },
});
