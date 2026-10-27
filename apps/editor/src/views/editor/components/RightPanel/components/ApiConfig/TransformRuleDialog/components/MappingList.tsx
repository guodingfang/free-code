import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElCheckbox, ElInput } from 'element-plus';
import type { CheckboxValueType } from 'element-plus';
import { Button } from '@free-code/ui';
import { addMappingBtn, arrow, checkRow, mappingRow, mappingToolbar, opRow } from '../styles';
import type { TransformFormApi } from '../types';

/** 字段投影映射表：目标字段 ← 源字段逐行编辑，「多选」后进入勾选态批量删除 */
export default defineComponent({
  name: 'TransformMappingList',
  props: {
    api: { type: Object as PropType<TransformFormApi>, required: true },
  },
  setup(props) {
    const renderToolbar = () => {
      const api = props.api;
      if (!api.form.mapping.length) return null;
      if (!api.multiMode.value) {
        return (
          <Button size="small" text type="primary" class={mappingToolbar} onClick={api.toggleMulti}>
            多选
          </Button>
        );
      }
      return (
        <div class={mappingToolbar}>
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

          <div class="ml-auto">
            <Button
              type="danger"
              plain
              disabled={api.selectedCount() === 0}
              onClick={() => api.removeSelectedMapping()}
            >
              删除选中
            </Button>
            <Button onClick={api.cancelMulti}>取消</Button>
          </div>
        </div>
      );
    };

    const renderRow = (rowIndex: number) => {
      const api = props.api;
      const row = api.form.mapping[rowIndex];
      return (
        <div
          key={rowIndex}
          class={api.multiMode.value ? `${mappingRow} ${checkRow}` : mappingRow}
          onClick={api.multiMode.value ? () => api.toggleCheck(rowIndex) : undefined}
        >
          {api.multiMode.value ? (
            // pointer-events:none 让点击穿透到行（行 onClick 负责勾选），避免 checkbox 自带事件与行事件双触发
            <ElCheckbox modelValue={api.isChecked(rowIndex)} style={{ pointerEvents: 'none' }} />
          ) : null}
          <ElInput
            modelValue={row.target}
            onUpdate:modelValue={(value: string) => (row.target = value)}
            placeholder="目标字段"
            disabled={api.multiMode.value}
            style={{ width: '110px', flexShrink: 0 }}
          />
          <span class={arrow}>←</span>
          <ElInput
            modelValue={row.source}
            onUpdate:modelValue={(value: string) => (row.source = value)}
            placeholder="源字段（如 id、item.name）"
            disabled={api.multiMode.value}
            style={{ flex: 1, minWidth: 0 }}
          />
        </div>
      );
    };

    return () => (
      <div style={{ width: '100%' }}>
        {renderToolbar()}
        {props.api.form.mapping.map((_, rowIndex) => renderRow(rowIndex))}
        <div class={opRow}>
          <Button class={addMappingBtn} onClick={props.api.addMapping}>
            + 添加映射
          </Button>
        </div>
      </div>
    );
  },
});
