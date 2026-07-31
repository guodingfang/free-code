import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { ElButton } from 'element-plus';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: { ...BaseComponent.props },
  setup(props, { slots }) {
    const { id, type, componentRef, config } = props;
    return () => {
      const { label, ...buttonProps } = config.props || {};
      return (
        <div ref={componentRef} style={{ ...config?.style, display: 'inline-block' }} data-id={id} data-type={type}>
          <ElButton {...buttonProps}>{label || slots?.default?.()}</ElButton>
        </div>
      );
    };
  },
});
