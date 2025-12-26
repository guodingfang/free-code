import { defineComponent } from 'vue';
import type { ComponentType } from '@/packages/types';
import { BaseComponent } from '@/packages/Abstract';
import { ElButton, ElForm, ElFormItem } from 'element-plus';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: {
    ...BaseComponent.props,
  },
  setup(props, { slots }) {
    const { id, type, componentRef, config } = props;
    return () => (
      <div ref={componentRef}>
        <ElForm inline={true} style={config?.style} data-id={id} data-type={type}>
          {slots?.default?.()}
          <ElFormItem>
            <ElButton type="primary">查询</ElButton>
            <ElButton type="primary" plain>
              重置
            </ElButton>
          </ElFormItem>
        </ElForm>
      </div>
    );
  },
});
