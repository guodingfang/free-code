import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../Abstract';

/**
 * 组合组件（Composite）：容器型组件，把「存为组合组件」的子树作为 default 插槽渲染。
 * 页面中作为一个可整体选中/移动的单元；子树在 elementsMap 里与普通组件无异。
 */
export default defineComponent<ComponentType & { componentRef: any }>({
  props: {
    ...BaseComponent.props,
  },
  setup(props, { slots }) {
    return () => {
      const { id, type, componentRef, config } = props;
      const title = (config as any)?.props?.title;
      return (
        <div ref={componentRef} style={config?.style} data-id={id} data-type={type}>
          {title ? (
            <div class="free-composite-title" style={{ fontSize: '14px', fontWeight: 600, marginBottom: '12px' }}>
              {title}
            </div>
          ) : null}
          {slots?.default?.()}
        </div>
      );
    };
  },
});
