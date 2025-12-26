import { defineComponent } from 'vue';
import type { ComponentType } from '@/packages/types';
import { BaseComponent } from '@/packages/Abstract';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: {
    ...BaseComponent.props,
  },
  setup(props, { slots }) {
    const { id, type, componentRef, config } = props;
    return () => (
      <div ref={componentRef} style={config?.style} data-id={id} data-type={type}>
        {slots?.default?.()}
      </div>
    );
  },
});
