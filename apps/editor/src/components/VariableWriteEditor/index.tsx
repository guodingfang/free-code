import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElDropdown, ElDropdownItem, ElDropdownMenu } from 'element-plus';
import { Button } from '@free-code/ui';
import type { PageVariable, VariableWriteRule } from '@free-code/types';
import WriteRow from './components/WriteRow';
import { VAR_TYPE_LABEL } from './helpers';
import { actionsClass, editorClass, headerClass, hintClass, rowGridClass, warnClass } from './styles';
import { useVariableWrites } from './useVariableWrites';

export { lastSegmentOf, leafPathsOf, variableShapePaths, variableSeedOf, resolveVariableWrites } from './helpers';

/**
 * 字段级变量写入编辑器：一行一条规则，留空 = 整个 data / 整个变量；可按同名补全。
 */
export default defineComponent({
  name: 'VariableWriteEditor',
  props: {
    modelValue: { type: Array as PropType<VariableWriteRule[]>, default: () => [] },
    /** 页面变量（目标选择 + 字段路径提示） */
    variables: { type: Array as PropType<PageVariable[]>, default: () => [] },
    /** 返回 data 里可选的字段路径（来自响应样例 / 契约） */
    sourceOptions: { type: Array as PropType<string[]>, default: () => [] },
    readonly: { type: Boolean, default: false },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const api = useVariableWrites({
      modelValue: () => props.modelValue,
      variables: () => props.variables,
      sourceOptions: () => props.sourceOptions,
      readonly: () => props.readonly,
      onChange: (next) => emit('update:modelValue', next),
    });

    const renderActions = () => {
      const disabled = api.disabled.value;
      return (
        <div class={actionsClass} data-variable-write-actions>
          <Button onClick={api.addRow} disabled={disabled}>
            + 添加写入
          </Button>
          {!disabled && api.completableVariables.value.length ? (
            <ElDropdown trigger="click" onCommand={(name: string) => api.fillByName(name)}>
              {{
                default: () => (
                  <Button size="small" text type="primary" disabled={!api.sourceOptions.value.length}>
                    按同名补全
                  </Button>
                ),
                dropdown: () => (
                  <ElDropdownMenu>
                    {api.completableVariables.value.map((variable) => (
                      <ElDropdownItem key={variable.name} command={variable.name}>
                        {variable.name}（{VAR_TYPE_LABEL[variable.type] || variable.type}）
                      </ElDropdownItem>
                    ))}
                  </ElDropdownMenu>
                ),
              }}
            </ElDropdown>
          ) : null}
        </div>
      );
    };

    return () => (
      <div class={editorClass} data-variable-write>
        {api.rows.value.length ? (
          <div class={`${rowGridClass} ${headerClass}`}>
            <span>取返回值</span>
            <span />
            <span>页面变量</span>
            <span>变量内字段</span>
            <span />
          </div>
        ) : null}

        {api.rows.value.map((rule, index) => (
          <WriteRow key={index} api={api} rule={rule} index={index} />
        ))}

        {renderActions()}

        <div class={hintClass}>{api.sourceHint.value}</div>
        {api.missingVariables.value.length ? (
          <div class={warnClass}>{api.missingVariables.value.join('、')} 不存在，保存时按返回样例自动创建。</div>
        ) : null}
      </div>
    );
  },
});
