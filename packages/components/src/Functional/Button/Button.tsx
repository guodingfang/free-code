import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent, containerFillStyle } from '../../Abstract';
import { ElButton } from 'element-plus';

export default defineComponent<ComponentType & { componentRef: any; onClick?: (...args: any[]) => any }>({
  props: { ...BaseComponent.props, onClick: Function },
  setup(props, { slots }) {
    return () => {
      const { id, type, componentRef, config } = props;
      const { label, ...buttonProps } = config.props || {};
      return (
        <div ref={componentRef} style={{ display: 'inline-block', ...config?.style }} data-id={id} data-type={type}>
          <ElButton {...buttonProps} style={containerFillStyle(config?.style)} onClick={() => props.onClick?.()}>
            {label || slots?.default?.()}
          </ElButton>
        </div>
      );
    };
  },
});
