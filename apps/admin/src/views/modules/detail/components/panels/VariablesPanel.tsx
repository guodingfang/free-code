import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElTag } from 'element-plus';
import type { ModuleVariable } from '@free-code/types';
import GridPanel from '@/components/DetailGridPanel';
import { VARIABLE_EMPTY_HINT, variableColumns, variableStatusLabel, variableValueTypeLabel } from '../../constants';

/** 模块级变量分区 */
export default defineComponent({
  name: 'ModuleVariablesPanel',
  props: {
    list: { type: Array as PropType<ModuleVariable[]>, required: true },
    loading: { type: Boolean, default: false },
  },
  setup(props) {
    return () => (
      <GridPanel
        columns={variableColumns}
        data={props.list}
        loading={props.loading}
        hint={VARIABLE_EMPTY_HINT}
        v-slots={{
          valueType: ({ row }: any) => (
            <ElTag size="small" type="info">
              {variableValueTypeLabel[row.valueType] || row.valueType}
            </ElTag>
          ),
          value: ({ row }: any) => (
            <span class="font-mono text-xs">
              {row.value == null || row.value === ''
                ? '—'
                : typeof row.value === 'object'
                  ? JSON.stringify(row.value)
                  : String(row.value)}
            </span>
          ),
          status: ({ row }: any) => (
            <ElTag size="small" type={row.status === 'enabled' ? 'success' : 'info'}>
              {variableStatusLabel[row.status] || row.status}
            </ElTag>
          ),
        }}
      />
    );
  },
});
