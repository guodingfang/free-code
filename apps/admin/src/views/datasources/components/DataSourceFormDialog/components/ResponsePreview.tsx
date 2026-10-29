import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { Button } from '@free-code/ui';
import { ElInput, ElScrollbar } from 'element-plus';
import { codeTextareaClass, mockPreviewBoxClass, mockPreviewTextClass, mockPreviewToggleClass } from '../styles';
import Section from './Section';
import type { DataSourceForm } from '../types';

/** api 类型：Mock 数据编辑 + 格式化预览 */
export default defineComponent({
  name: 'DataSourceResponsePreview',
  props: {
    form: { type: Object as PropType<DataSourceForm>, required: true },
    showPreview: { type: Boolean, default: false },
    previewContent: { type: String, required: true },
    onTogglePreview: { type: Function as PropType<() => void>, required: true },
  },
  setup(props) {
    return () => (
      <Section title="Mock 数据" meta="优先级最高：配置后不再发出真实请求">
        <div>
          <ElInput
            v-model={props.form.mockDataText}
            type="textarea"
            rows={4}
            placeholder="无后端时的本地 mock 响应（JSON），优先级最高"
            class={codeTextareaClass}
          />
          <div class={mockPreviewToggleClass}>
            <Button size="small" link type="primary" onClick={props.onTogglePreview}>
              {props.showPreview ? '收起 Mock 预览' : '预览 Mock'}
            </Button>
          </div>
          {props.showPreview && (
            <ElScrollbar maxHeight="220px" class={mockPreviewBoxClass}>
              <pre class={mockPreviewTextClass}>{props.previewContent}</pre>
            </ElScrollbar>
          )}
        </div>
      </Section>
    );
  },
});
