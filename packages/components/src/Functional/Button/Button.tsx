import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { ElButton } from 'element-plus';

export default defineComponent<ComponentType & { componentRef: any; onClick?: Function }>({
  props: { ...BaseComponent.props, onClick: Function },
  setup(props, { slots }) {
    return () => {
      const { id, type, componentRef, config } = props;
      const { label, ...buttonProps } = config.props || {};
      return (
        <div ref={componentRef} style={{ ...config?.style, display: 'inline-block' }} data-id={id} data-type={type}>
          <ElButton {...buttonProps} onClick={() => props.onClick?.()}>
            {label || slots?.default?.()}
          </ElButton>
        </div>
      );
    };
  },
});
