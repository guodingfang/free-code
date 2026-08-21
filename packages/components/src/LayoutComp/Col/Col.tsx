import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { ElCol } from 'element-plus';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: { ...BaseComponent.props },
  setup(props, { slots }) {
    return () => {
      const { id, type, componentRef, config } = props;
      return (
        <ElCol style={config?.style} data-id={id} data-type={type} {...config.props}>
          <div ref={componentRef}>{slots?.default?.()}</div>
        </ElCol>
      );
    };
  },
});
