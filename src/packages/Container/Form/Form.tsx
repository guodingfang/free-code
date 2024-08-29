import { defineComponent } from 'vue';
import type { ComponentType } from '@/packages/types';
import { BaseComponent } from '@/packages/Abstract';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: {
    ...BaseComponent.props,
  },
  setup(props, { slots }) {
    return () => (
      <div ref={props.componentRef} style={props?.config?.style} data-id={props.id} data-type={props.type}>
        {slots?.default?.()}
      </div>
    );
  },
});
