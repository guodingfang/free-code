import { computed, defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { ElButton, ElUpload } from 'element-plus';
import { BaseComponent } from '../../Abstract';
import { resolveHeaders } from '../shared/resolveHeaders';

const listTypeValues = ['text', 'picture', 'picture-card'];

const resolveListType = (listType: any): 'text' | 'picture' | 'picture-card' =>
  listTypeValues.includes(listType) ? listType : 'text';

const toolbarStyle: Record<string, string> = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  color: 'var(--el-text-color-placeholder)',
};

const draggerTextStyle: Record<string, string> = {
  marginTop: '8px',
  fontSize: '14px',
  lineHeight: '22px',
  color: 'var(--el-text-color-regular)',
};

const highlightedStyle: Record<string, string> = {
  color: 'var(--el-color-primary)',
  fontStyle: 'normal',
};

const tipStyle: Record<string, string> = {
  marginTop: '8px',
  fontSize: '12px',
  lineHeight: '18px',
  color: 'var(--el-text-color-secondary)',
};

const errorStyle: Record<string, string> = {
  marginTop: '4px',
  fontSize: '12px',
  lineHeight: '18px',
  color: 'var(--danger-color)',
};

/**
 * 文件上传：EP ElUpload 的封装，不挂在表单里，值变更事件直接回传文件列表。
 * 拖拽模式交给 EP 的 dragger 外壳，这里只提供内容，保持与 EP 默认视觉一致。
 */
export default defineComponent<ComponentType & { componentRef: any; onChange?: (...args: any[]) => any }>({
  props: { ...BaseComponent.props, onChange: Function },
  setup(props) {
    const settings = computed(() => (props.config?.props || {}) as Record<string, any>);

    return () => {
      const { id, type, componentRef, config } = props;
      const current = settings.value;
      const { headers: requestHeaders, invalid: headersInvalid } = resolveHeaders(current.headers);
      const limit = Number(current.limit);

      const trigger = current.drag ? (
        <div style={toolbarStyle}>
          <svg
            viewBox="0 0 24 24"
            width="40"
            height="40"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
            aria-hidden="true"
          >
            <path d="M12 16V4m0 0L7 9m5-5 5 5" stroke-linecap="round" stroke-linejoin="round" />
            <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" stroke-linecap="round" />
          </svg>
          <div style={draggerTextStyle}>
            将文件拖到此处，或<em style={highlightedStyle}>点击选择</em>
          </div>
        </div>
      ) : (
        <ElButton type="primary" disabled={!!current.disabled}>
          {current.buttonText || '点击上传'}
        </ElButton>
      );

      return (
        <div ref={componentRef} style={config?.style} data-id={id} data-type={type}>
          <ElUpload
            action={current.action || undefined}
            name={current.name || 'file'}
            multiple={!!current.multiple}
            limit={Number.isFinite(limit) && limit > 0 ? limit : undefined}
            accept={current.accept || undefined}
            listType={resolveListType(current.listType)}
            drag={!!current.drag}
            autoUpload={current.autoUpload !== false}
            showFileList={current.showFileList !== false}
            disabled={!!current.disabled}
            headers={requestHeaders}
            // 上传没有 modelValue：值变更事件负载与绑定值一致（文件列表）
            onChange={(_file: any, fileList: any[]) => props.onChange?.(fileList)}
          >
            {trigger}
          </ElUpload>
          {headersInvalid ? <div style={errorStyle}>请求头不是合法的 JSON 对象，已忽略</div> : null}
          {current.tip ? <div style={tipStyle}>{current.tip}</div> : null}
        </div>
      );
    };
  },
});
