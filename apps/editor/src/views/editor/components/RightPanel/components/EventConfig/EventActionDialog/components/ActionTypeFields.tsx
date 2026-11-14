import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { FormList } from '@free-code/ui/Form';
import FieldNameSelect from '@/components/CustomRenderers/FieldNameSelect';
import ApiArgsEditor from '@/components/ApiArgsEditor';
import type { ApiArgRow } from '@/components/ApiArgsEditor';
import { variableSchemaItem, setVariableSchemaItem } from '../constants';
import { hintClass } from '../styles';
import type { ActionDraftApi } from '../composables/useActionDraft';

/** 动作类型相关字段：schema 驱动的表单 + 参数覆盖 / 重置预览的专用插槽 */
export default defineComponent({
  name: 'EventActionTypeFields',
  props: {
    api: { type: Object as PropType<ActionDraftApi>, required: true },
  },
  setup(props) {
    return () => {
      const api = props.api;
      return (
        <div>
          <FormList
            modelValue={api.form}
            schema={api.schema.value}
            v-slots={{
              args: () => (
                <ApiArgsEditor
                  modelValue={api.argsRows.value}
                  method={api.currentMethod.value}
                  onUpdate:modelValue={(rows: ApiArgRow[]) => (api.argsRows.value = rows)}
                />
              ),
              variablePaths: () => <FieldNameSelect formData={api.form} item={variableSchemaItem} inline />,
              variablePath: () => <FieldNameSelect formData={api.form} item={setVariableSchemaItem} inline />,
            }}
          />
          {api.form.type === 'callApi' ? (
            <div class={hintClass}>
              留空 = 直接使用接口自身的请求参数；这里配置的同名参数只覆盖本次事件调用。接口的默认参数在页面接口弹窗的
              「入参」Tab 配置。
            </div>
          ) : null}
          {api.form.type === 'resetVariable' ? (
            <div class={hintClass}>
              <div>
                可多选：选变量本身 = 重置整个变量（对象整体恢复默认值），展开后选属性 =
                只重置该属性；同时选祖先与属性时以祖先为准。默认值在左侧页面变量面板配置。
              </div>
              {api.resetPreviewLines.value.slice(0, 6).map((line) => (
                <div key={line} class="mt-1">
                  {line}
                </div>
              ))}
              {api.resetPreviewLines.value.length > 6 ? (
                <div class="mt-1">…共 {api.resetPreviewLines.value.length} 项</div>
              ) : null}
            </div>
          ) : null}
          {api.form.type === 'setVariable' ? (
            <div class={hintClass}>
              写入页面变量。值支持 true / false / 数字 / 文本；填 <code>{'{{ vars.x }}'}</code>{' '}
              这类表达式会先求值。Modal / Drawer 的打开、关闭通常就是设置对应变量。
            </div>
          ) : null}
        </div>
      );
    };
  },
});
