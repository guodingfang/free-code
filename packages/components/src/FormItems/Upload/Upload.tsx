import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { ElUpload, ElButton, ElFormItem } from 'element-plus';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: { ...BaseComponent.props },
  setup(props) {
    return () => {
      const { id, type, config } = props;
      const { formItem, ...rest } = config.props || {};
      return (
        <ElFormItem {...formItem} style={config?.style} data-id={id} data-type={type}>
          <ElUpload {...rest}>
            <ElButton type="primary">点击上传</ElButton>
          </ElUpload>
        </ElFormItem>
      );
    };
  },
});
