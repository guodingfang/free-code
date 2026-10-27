import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElCheckbox, ElInput, ElOption, ElOptionGroup, ElSelect } from 'element-plus';
import type { ApiArgMode } from '@free-code/types';
import { findPickedExpr } from '../helpers';
import type { ApiArgRow, BindingCandidate } from '../helpers';
import { checkRow, row } from '../styles';
import type { ArgRowsApi } from '../useArgRows';

/** 单条请求参数行：参数名 + 变量下拉 + 值 + （非 GET）归置通道 */
export default defineComponent({
  name: 'ApiArgRow',
  props: {
    api: { type: Object as PropType<ArgRowsApi>, required: true },
    argRow: { type: Object as PropType<ApiArgRow>, required: true },
    index: { type: Number, required: true },
    disabled: { type: Boolean, default: false },
  },
  setup(props) {
    // 「选择变量」下拉：从绑定文本推导当前选中项做回显，选中即回调 expr
    const renderBindingSelect = (text: string, onPick: (expr: string) => void) => {
      const candidates = props.api.bindingCandidates.value;
      const picked = findPickedExpr(text, candidates);
      const groups: Record<string, BindingCandidate[]> = {};
      candidates.forEach((candidate) => {
        (groups[candidate.group] = groups[candidate.group] || []).push(candidate);
      });
      return (
        <ElSelect
          modelValue={picked}
          onUpdate:modelValue={(value: string) => {
            if (value) onPick(value);
          }}
          placeholder="选择变量"
          clearable
          disabled={props.disabled}
          style={{ flex: '1', minWidth: '110px', maxWidth: '180px' }}
        >
          {Object.entries(groups).map(([group, items]) => (
            <ElOptionGroup key={group} label={group}>
              {items.map((candidate) => (
                <ElOption key={candidate.expr} label={candidate.label} value={candidate.expr} />
              ))}
            </ElOptionGroup>
          ))}
        </ElSelect>
      );
    };

    return () => {
      const api = props.api;
      const argRow = props.argRow;
      const rowIndex = props.index;
      return (
        <div
          class={api.multiMode.value ? `${row} ${checkRow}` : row}
          onClick={api.multiMode.value ? () => api.toggleCheck(rowIndex) : undefined}
        >
          {api.multiMode.value ? (
            // pointer-events:none 让点击穿透到行（行 onClick 负责勾选），避免 checkbox 自带事件与行事件双触发
            <ElCheckbox modelValue={api.isChecked(rowIndex)} style={{ pointerEvents: 'none' }} />
          ) : null}
          <ElInput
            modelValue={argRow.key}
            onUpdate:modelValue={(value: string) => api.patchRow(rowIndex, { key: value })}
            placeholder="参数名（留空=展开对象）"
            disabled={props.disabled}
            style={{ flex: '1', minWidth: '80px' }}
          />
          {renderBindingSelect(argRow.value, (expr) => api.patchRow(rowIndex, { value: expr }))}
          <ElInput
            modelValue={argRow.value}
            onUpdate:modelValue={(value: string) => api.patchRow(rowIndex, { value })}
            placeholder="值（可填 {{ vars.xxx }}）"
            disabled={props.disabled}
            style={{ flex: '2', minWidth: '120px' }}
          />
          {api.showMode.value && (
            <ElSelect
              modelValue={argRow.mode || 'body'}
              onUpdate:modelValue={(value: ApiArgMode) => api.setArgMode(rowIndex, value)}
              disabled={props.disabled}
              style={{ flexShrink: '0', width: '86px' }}
            >
              <ElOption label="query" value="query" />
              <ElOption label="body" value="body" />
            </ElSelect>
          )}
        </div>
      );
    };
  },
});
