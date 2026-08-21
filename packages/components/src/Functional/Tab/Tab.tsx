import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { ElTabPane } from 'element-plus';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: {
    ...BaseComponent.props,
  },
  setup(props, { slots }) {
    return () => {
      const { id, type, componentRef, config } = props;
      return (
        <div ref={componentRef}>
          <ElTabPane {...config?.props} style={config?.style} data-id={id} data-type={type}>
            {slots?.default?.()}
          </ElTabPane>
        </div>
      );
    };
  },
});
