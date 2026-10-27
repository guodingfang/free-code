import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElInput, ElInputNumber, ElOption, ElSelect } from 'element-plus';
import { ENV_FIELDS, METHODS } from '../constants';
import { gridClass } from '../styles';
import FieldRow from './FieldRow';
import Section from './Section';
import type { DataSourceForm } from '../types';

/** api 类型：请求 URL / 方式 / 超时 + 四套环境地址 */
export default defineComponent({
  name: 'DataSourceEnvSection',
  props: {
    form: { type: Object as PropType<DataSourceForm>, required: true },
  },
  setup(props) {
    return () => (
      <Section title="请求配置">
        <div class={gridClass}>
          <FieldRow label="请求 URL" full>
            <ElInput v-model={props.form.url} placeholder="/api/users" maxlength={200} />
          </FieldRow>
          <FieldRow label="请求方式">
            <ElSelect v-model={props.form.method} style={{ width: '100%' }}>
              {METHODS.map((method) => (
                <ElOption key={method} label={method} value={method} />
              ))}
            </ElSelect>
          </FieldRow>
          <FieldRow label="超时（ms）">
            <ElInputNumber v-model={props.form.timeout} min={0} step={1000} style={{ width: '100%' }} />
          </FieldRow>
          {ENV_FIELDS.map((envField) => (
            <FieldRow key={envField.key} label={envField.label}>
              <ElInput v-model={props.form[envField.key]} placeholder={envField.placeholder} maxlength={200} />
            </FieldRow>
          ))}
        </div>
      </Section>
    );
  },
});
