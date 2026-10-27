import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElInput } from 'element-plus';
import { gridClass } from '../styles';
import FieldRow from './FieldRow';
import Section from './Section';
import type { DataSourceForm } from '../types';

/** api 类型：响应包络字段映射 */
export default defineComponent({
  name: 'DataSourceResultMappingSection',
  props: {
    form: { type: Object as PropType<DataSourceForm>, required: true },
  },
  setup(props) {
    return () => (
      <Section title="响应解析" meta="默认按 { code, data, msg } 解包">
        <div class={gridClass}>
          <FieldRow label="成功标识字段">
            <ElInput v-model={props.form.resultCode} placeholder="code" />
          </FieldRow>
          <FieldRow label="成功标识值">
            <ElInput v-model={props.form.resultCodeValue} placeholder="0" />
          </FieldRow>
          <FieldRow label="数据字段">
            <ElInput v-model={props.form.resultData} placeholder="data" />
          </FieldRow>
          <FieldRow label="消息字段">
            <ElInput v-model={props.form.resultMsg} placeholder="msg" />
          </FieldRow>
        </div>
      </Section>
    );
  },
});
