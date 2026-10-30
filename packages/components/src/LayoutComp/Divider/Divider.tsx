import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { ElDivider } from 'element-plus';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: { ...BaseComponent.props },
  setup(props) {
    return () => {
      const { id, type, componentRef, config } = props;
      // content 不是 ElDivider 的 prop，要作为子节点渲染；其余属性（方向 / 边框样式 / 内容位置）原样透传
      const { content, ...rest } = config.props || {};
      return (
        <div ref={componentRef} style={config?.style} data-id={id} data-type={type}>
          <ElDivider {...rest}>{content}</ElDivider>
        </div>
      );
    };
  },
});
