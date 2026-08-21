import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: { ...BaseComponent.props },
  setup(props, { slots }) {
    return () => {
      const { id, type, componentRef, config } = props;
      const { level = 2, text, ...rest } = config.props || {};
      const Tag = `h${level}` as keyof HTMLElementTagNameMap;
      return (
        <div ref={componentRef} style={config?.style} data-id={id} data-type={type}>
          <Tag {...rest}>{text || slots?.default?.()}</Tag>
        </div>
      );
    };
  },
});
