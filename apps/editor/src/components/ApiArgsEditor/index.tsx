import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElCheckbox } from 'element-plus';
import type { CheckboxValueType } from 'element-plus';
import { Button } from '@free-code/ui';
import ArgRow from './components/ArgRow';
import type { ApiArgRow } from './helpers';
import { argsBox, argsHint, argsToolbar } from './styles';
import { useArgRows } from './useArgRows';

export { apiArgDefaultMode, apiArgsToRows, rowsToApiArgs, hasApiArgs } from './helpers';
export type { ApiArgRow } from './helpers';

/**
 * 接口动态参数行编辑器（事件动作「调用接口」与自动加载参数共用）。
 *
 * - 参数名留空 = 展开对象；值为普通对象时每个字段成为一个请求参数
 * - 值可填 `{{ vars.xxx }}` / `{{ apis.xxx.data }}` 等表达式，运行期求值
 * - 非 GET 请求才显示 query/body 归置下拉，缺省归置按 method 推断
 * - 多选删除与 TransformRuleDialog / PageVar 同模式：删除按钮不常驻
 */
export default defineComponent({
  name: 'ApiArgsEditor',
  props: {
    modelValue: { type: Array as PropType<ApiArgRow[]>, default: () => [] },
    /** 当前接口请求方法：决定是否显示 query/body 归置、缺省归置通道 */
    method: { type: String, default: 'GET' },
    readonly: { type: Boolean, default: false },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const api = useArgRows({
      modelValue: () => props.modelValue,
      method: () => props.method,
      onChange: (rows) => emit('update:modelValue', rows),
    });

    const renderToolbar = () => {
      if (!api.rows.value.length || props.readonly) return null;
      if (!api.multiMode.value) {
        return (
          <Button size="small" text type="primary" class={argsToolbar} onClick={api.toggleMulti}>
            多选
          </Button>
        );
      }
      return (
        <>
          <ElCheckbox
            modelValue={api.isAllChecked()}
            indeterminate={api.selectedCount() > 0 && !api.isAllChecked()}
            onUpdate:modelValue={(value: CheckboxValueType) => api.toggleAll(value === true)}
          >
            全选
          </ElCheckbox>
          <span style={{ fontSize: '12px', color: 'var(--foreground-color-secondary)' }}>
            已选 {api.selectedCount()}
          </span>
          <div style={{ marginLeft: 'auto' }}>
            <Button type="danger" plain disabled={api.selectedCount() === 0} onClick={api.removeSelectedArgs}>
              删除选中
            </Button>
            <Button onClick={api.cancelMulti}>取消</Button>
          </div>
        </>
      );
    };

    return () => {
      const disabled = props.readonly || api.multiMode.value;
      return (
        <div class={argsBox}>
          <div class={argsToolbar}>
            <Button onClick={api.addArg} disabled={props.readonly}>
              + 添加参数
            </Button>
            {renderToolbar()}
          </div>
          {api.rows.value.map((argRow, rowIndex) => (
            <ArgRow key={rowIndex} api={api} argRow={argRow} index={rowIndex} disabled={disabled} />
          ))}
          {api.rows.value.length ? (
            <div class={argsHint}>
              参数名留空 = 把所选对象变量的每个字段展开为请求参数；与显式参数同名时显式参数优先。
            </div>
          ) : null}
        </div>
      );
    };
  },
});
