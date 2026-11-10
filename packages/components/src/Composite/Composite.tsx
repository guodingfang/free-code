import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../Abstract';

/**
 * 组合组件容器：把保存的子树作为 default 插槽渲染，子树在 elementsMap 里与普通组件无异。
 */
export default defineComponent<ComponentType & { componentRef: any }>({
  props: {
    ...BaseComponent.props,
  },
  setup(props, { slots }) {
    return () => {
      const { id, type, componentRef, config } = props;
      return (
        <div ref={componentRef} style={config?.style} data-id={id} data-type={type}>
          {slots?.default?.()}
        </div>
      );
    };
  },
});
