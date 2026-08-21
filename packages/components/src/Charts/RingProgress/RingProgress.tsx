import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { ElProgress } from 'element-plus';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: { ...BaseComponent.props },
  setup(props) {
    return () => {
      const { id, type, componentRef, config } = props;
      return (
        <div ref={componentRef} style={config?.style} data-id={id} data-type={type}>
          <ElProgress type="circle" {...config.props} />
        </div>
      );
    };
  },
});
