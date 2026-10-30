import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { ElSpace } from 'element-plus';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: { ...BaseComponent.props },
  setup(props, { slots }) {
    // 面板是文本输入：「20」按 px 数值处理，预置档位（small / default / large）原样交给 ElSpace
    const normalizeSize = (size: any) => {
      const text = typeof size === 'string' ? size.trim() : size;
      return typeof text === 'string' && /^\d+$/.test(text) ? Number(text) : text;
    };
    return () => {
      const { id, type, componentRef, config } = props;
      const { size, ...rest } = config.props || {};
      return (
        <div ref={componentRef} style={config?.style} data-id={id} data-type={type}>
          <ElSpace {...rest} size={normalizeSize(size)}>
            {slots?.default?.()}
          </ElSpace>
        </div>
      );
    };
  },
});
