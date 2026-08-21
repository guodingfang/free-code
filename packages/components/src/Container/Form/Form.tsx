import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { ElForm } from 'element-plus';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: {
    ...BaseComponent.props,
  },
  setup(props, { slots }) {
    return () => {
      const { id, type, componentRef, config } = props;
      return (
        <div ref={componentRef}>
          <ElForm style={config?.style} {...config.props} data-id={id} data-type={type}>
            {slots?.default?.()}
          </ElForm>
        </div>
      );
    };
  },
});
