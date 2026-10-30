import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent, containerFillStyle } from '../../Abstract';
import { ElImage } from 'element-plus';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: { ...BaseComponent.props },
  setup(props) {
    return () => {
      const { id, type, componentRef, config } = props;
      return (
        <div ref={componentRef} style={config?.style} data-id={id} data-type={type}>
          <ElImage {...config.props} style={containerFillStyle(config?.style)} />
        </div>
      );
    };
  },
});
