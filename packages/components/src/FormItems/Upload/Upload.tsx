import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { ElUpload, ElButton, ElFormItem } from 'element-plus';
import { useFieldValue } from '../useFieldValue';

/**
 * 请求头面板里是 JSON 文本：直接透传字符串会让 axios 把每个字符当成一个请求头。
 * 解析失败时不写回表单值（面板里的文本保留，避免用户输入被清掉），只在组件下方提示。
 */
const resolveHeaders = (raw: any): { headers?: Record<string, any>; invalid: boolean } => {
  if (raw === undefined || raw === null || raw === '') return { invalid: false };
  if (typeof raw !== 'string') return { headers: raw as Record<string, any>, invalid: false };
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return { headers: parsed, invalid: false };
  } catch {
    // 落到下面的 invalid
  }
  return { invalid: true };
};

const headerErrorStyle: Record<string, string> = {
  marginTop: '4px',
  fontSize: '12px',
  lineHeight: '18px',
  color: 'var(--danger-color)',
};

export default defineComponent<ComponentType & { componentRef: any; onChange?: Function }>({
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
