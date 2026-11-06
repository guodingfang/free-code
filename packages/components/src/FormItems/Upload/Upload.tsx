import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { ElUpload, ElButton, ElFormItem } from 'element-plus';
import { useFieldValue } from '../useFieldValue';
import { resolveHeaders } from '../../Functional/shared/resolveHeaders';

const headerErrorStyle: Record<string, string> = {
  marginTop: '4px',
  fontSize: '12px',
  lineHeight: '18px',
  color: 'var(--danger-color)',
};

export default defineComponent<ComponentType & { componentRef: any; onChange?: (...args: any[]) => any }>({
  props: { ...BaseComponent.props, onChange: Function },
  setup(props) {
    const model = useFieldValue(() => props.config);
    return () => {
      const { id, type, config } = props;
      const { formItem, headers, ...rest } = config.props || {};
      const { headers: requestHeaders, invalid: headersInvalid } = resolveHeaders(headers);
      return (
        <ElFormItem {...formItem} style={config?.style} data-id={id} data-type={type}>
          {/* 上传没有 modelValue：双向绑定的是文件列表（file-list） */}
          <ElUpload
            {...rest}
            headers={requestHeaders}
            v-model:fileList={model.value}
            // 值变更事件负载与绑定值一致（文件列表），而不是 EP 的 (file, fileList) 两个参数
            onChange={(_file: any, fileList: any) => props.onChange?.(fileList)}
          >
            <ElButton type="primary">点击上传</ElButton>
          </ElUpload>
          {headersInvalid ? <div style={headerErrorStyle}>请求头不是合法的 JSON 对象，已忽略</div> : null}
        </ElFormItem>
      );
    };
  },
});
