import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { ElUpload, ElButton, ElFormItem } from 'element-plus';
import { useFieldValue } from '../useFieldValue';

export default defineComponent<ComponentType & { componentRef: any; onChange?: Function }>({
  props: { ...BaseComponent.props, onChange: Function },
  setup(props) {
    const model = useFieldValue(() => props.config);
    return () => {
      const { id, type, config } = props;
      const { formItem, ...rest } = config.props || {};
      return (
        <ElFormItem {...formItem} style={config?.style} data-id={id} data-type={type}>
          {/* 上传没有 modelValue：双向绑定的是文件列表（file-list） */}
          <ElUpload
            {...rest}
            v-model:fileList={model.value}
            // 值变更事件负载与绑定值一致（文件列表），而不是 EP 的 (file, fileList) 两个参数
            onChange={(_file: any, fileList: any) => props.onChange?.(fileList)}
          >
            <ElButton type="primary">点击上传</ElButton>
          </ElUpload>
        </ElFormItem>
      );
    };
  },
});
