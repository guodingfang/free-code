import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent, containerFillStyle } from '../../Abstract';
import { ElTag } from 'element-plus';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: {
    ...BaseComponent.props,
  },
  setup(props, { slots }) {
    return () => {
      const { id, type, componentRef, config } = props;
      const { content, ...rest } = config.props || {};
      return (
        <div ref={componentRef} style={{ display: 'inline-block', ...config?.style }} data-id={id} data-type={type}>
          <ElTag {...rest} style={containerFillStyle(config?.style)}>
            {content || slots?.default?.()}
          </ElTag>
        </div>
      );
    };
  },
});
