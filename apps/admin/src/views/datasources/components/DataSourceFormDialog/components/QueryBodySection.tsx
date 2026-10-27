import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElInput } from 'element-plus';
import { codeTextareaClass } from '../styles';
import Section from './Section';
import type { DataSourceForm } from '../types';

/** api 类型：Query 参数 + （body 型方法才有的）Body 请求体 */
export default defineComponent({
  name: 'DataSourceQueryBodySection',
  props: {
    form: { type: Object as PropType<DataSourceForm>, required: true },
    bodyMethod: { type: Boolean, default: false },
  },
  setup(props) {
    return () => (
      <>
        <Section title={props.bodyMethod ? 'Query 参数' : '请求参数（Query）'} meta="始终拼在 URL 查询串上">
          <ElInput
            v-model={props.form.paramsText}
            type="textarea"
            rows={3}
            placeholder='JSON 对象，如 {"page":1,"pageSize":20}'
            class={codeTextareaClass}
          />
        </Section>
        {props.bodyMethod && (
          <Section title="Body 请求体" meta={`仅 ${props.form.method} 携带，留空则不发送请求体`}>
            <ElInput
              v-model={props.form.bodyText}
              type="textarea"
              rows={4}
              placeholder='JSON 请求体，如 {"id":1,"name":"张三"}'
              class={codeTextareaClass}
            />
          </Section>
        )}
      </>
    );
  },
});
