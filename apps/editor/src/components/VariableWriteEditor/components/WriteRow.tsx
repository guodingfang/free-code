import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElOption, ElSelect } from 'element-plus';
import { Button } from '@free-code/ui';
import type { VariableWriteRule } from '@free-code/types';
import { arrowClass, rowGridClass } from '../styles';
import type { VariableWritesApi } from '../useVariableWrites';

/** 单条写入规则行：取返回值 → 页面变量 · 变量内字段 · 删除 */
export default defineComponent({
  name: 'VariableWriteRow',
  props: {
    api: { type: Object as PropType<VariableWritesApi>, required: true },
    rule: { type: Object as PropType<VariableWriteRule>, required: true },
    index: { type: Number, required: true },
  },
  setup(props) {
    return () => {
      const api = props.api;
      const rule = props.rule;
      const index = props.index;
      const disabled = api.disabled.value;
      const shapePaths = api.shapePathsOf(rule.variable || '');
      return (
        <div class={rowGridClass} data-write-row={index}>
          <ElSelect
            class="w-full"
            modelValue={rule.source || ''}
            clearable
            filterable
            allowCreate
            disabled={disabled}
            placeholder="整个 data"
            onUpdate:modelValue={(value: string | undefined) => api.onSourceChange(index, value || '')}
          >
            {api.sourceOptions.value.map((path: string) => (
              <ElOption key={path} label={path} value={path} />
            ))}
          </ElSelect>
          <span class={arrowClass}>→</span>
          <ElSelect
            class="w-full"
            modelValue={rule.variable || ''}
            clearable
            filterable
            allowCreate
            disabled={disabled}
            placeholder="选择变量"
            onUpdate:modelValue={(value: string | undefined) => api.onVariableChange(index, value || '')}
          >
            {api.variableOptions.value.map((option) => (
              <ElOption key={option.value} label={option.label} value={option.value} />
            ))}
          </ElSelect>
          <ElSelect
            class="w-full"
            modelValue={rule.target || ''}
            clearable
            filterable
            allowCreate
            disabled={disabled}
            placeholder="整个变量"
            onUpdate:modelValue={(value: string | undefined) => api.onTargetChange(index, value || '')}
          >
            {shapePaths.map((path) => (
              <ElOption key={path} label={path} value={path} />
            ))}
          </ElSelect>
          <Button size="small" text type="danger" disabled={disabled} onClick={() => api.removeRow(index)}>
            删除
          </Button>
        </div>
      );
    };
  },
});
