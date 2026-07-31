import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: { ...BaseComponent.props },
  setup(props) {
    const { id, type, componentRef, config } = props;
    return () => (
      <div
        ref={componentRef}
        style={{ ...config?.style, minHeight: config.props?.height || '300px' }}
        data-id={id}
        data-type={type}
      />
    );
  },
});
