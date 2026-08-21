import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { ElLink } from 'element-plus';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: { ...BaseComponent.props },
  setup(props, { slots }) {
    return () => {
      const { id, type, componentRef, config } = props;
      const { text, ...linkProps } = config.props || {};
      return (
        <div ref={componentRef} style={config?.style} data-id={id} data-type={type}>
          <ElLink {...linkProps}>{text || slots?.default?.()}</ElLink>
        </div>
      );
    };
  },
});
