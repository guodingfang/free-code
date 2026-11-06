import { defineComponent, ref } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { ElButton, ElForm, ElFormItem } from 'element-plus';
import { css } from '@emotion/css';

export default defineComponent<
  ComponentType & { componentRef: any; onSearch?: (...args: any[]) => any; onReset?: (...args: any[]) => any }
>({
  props: { ...BaseComponent.props, onSearch: Function, onReset: Function },
  setup(props, { slots }) {
    const loading = ref(false);

    const handleSearch = async () => {
      const result = props.onSearch?.();
      if (result && typeof result.then === 'function') {
        loading.value = true;
        try {
          await result;
        } finally {
          loading.value = false;
        }
      }
    };

    return () => {
      const { id, type, componentRef, config } = props;
      const { searchText = '查询', resetText = '重置', labelWidth, ...formProps } = config.props || {};

      return (
        <div ref={componentRef} style={config?.style} data-id={id} data-type={type}>
          <ElForm
            inline
            labelWidth={labelWidth}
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
              <ElButton type="primary" loading={loading.value} onClick={handleSearch}>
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
