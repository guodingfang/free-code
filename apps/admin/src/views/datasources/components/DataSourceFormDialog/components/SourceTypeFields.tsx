import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElInput } from 'element-plus';
import { codeTextareaClass, gridClass } from '../styles';
import FieldRow from './FieldRow';
import Section from './Section';
import type { DataSourceForm } from '../types';

/** 非 api 类型：静态数据 / 表达式 / 数据库对应的分区 */
export default defineComponent({
  name: 'DataSourceSourceTypeFields',
  props: {
    form: { type: Object as PropType<DataSourceForm>, required: true },
  },
  setup(props) {
    return () => (
      <>
        {props.form.sourceType === 'static' && (
          <Section title="静态数据" meta="直接作为数据源内容，不发起请求">
            <ElInput
              v-model={props.form.dataText}
              type="textarea"
              rows={8}
              placeholder="JSON 数据（对象或数组）"
              class={codeTextareaClass}
            />
          </Section>
        )}

        {props.form.sourceType === 'expression' && (
          <Section title="表达式" meta="运行时求值，返回结果作为数据源内容">
            <ElInput
              v-model={props.form.expressionText}
              type="textarea"
              rows={6}
              placeholder="自定义表达式，如 { a: vars.page }"
              class={codeTextareaClass}
            />
          </Section>
        )}

        {props.form.sourceType === 'database' && (
          <Section title="数据库" meta="按连接名执行查询并返回结果集">
            <div class={gridClass}>
              <FieldRow label="连接名" full>
                <ElInput v-model={props.form.connection} placeholder="数据源连接名" maxlength={100} />
              </FieldRow>
              <FieldRow label="查询 SQL" full>
                <ElInput
                  v-model={props.form.sqlText}
                  type="textarea"
                  rows={6}
                  placeholder="SELECT * FROM t_user"
                  class={codeTextareaClass}
                />
              </FieldRow>
            </div>
          </Section>
        )}
      </>
    );
  },
});
