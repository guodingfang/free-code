import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent, containerFillStyle, ValueIcon } from '../../Abstract';
import { ElButton } from 'element-plus';

export default defineComponent<ComponentType & { componentRef: any; onClick?: (...args: any[]) => any }>({
  props: { ...BaseComponent.props, onClick: Function },
  setup(props, { slots }) {
    return () => {
      const { id, type, componentRef, config } = props;
      const { label, icon, iconSize, ...buttonProps } = config.props || {};
      const iconValue = String(icon || '').trim();
      return (
        <div ref={componentRef} style={{ display: 'inline-block', ...config?.style }} data-id={id} data-type={type}>
          <ElButton {...buttonProps} style={containerFillStyle(config?.style)} onClick={() => props.onClick?.()}>
            {iconValue ? (
              <span style={{ display: 'inline-flex', marginRight: label ? '4px' : undefined }}>
                <ValueIcon value={iconValue} width={iconSize || 18} height={iconSize || 18} />
              </span>
            ) : null}
            {label || slots?.default?.()}
          </ElButton>
        </div>
      );
    };
  },
});
