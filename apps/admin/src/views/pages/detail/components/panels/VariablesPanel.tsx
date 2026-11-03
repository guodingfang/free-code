import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElTag } from 'element-plus';
import DetailGridPanel from '@/components/DetailGridPanel';
import { VARIABLE_EMPTY_HINT, VARIABLE_TYPE_LABEL, variableColumns } from '../../constants';

interface PageVariableRow {
  name: string;
  type: string;
  defaultValue: string;
  origin: string;
  description: string;
}

/** 页面变量分区（只读） */
export default defineComponent({
  name: 'PageVariablesPanel',
  props: {
    list: { type: Array as PropType<PageVariableRow[]>, required: true },
    loading: { type: Boolean, default: false },
  },
  setup(props) {
    return () => (
      <DetailGridPanel
        columns={variableColumns}
        data={props.list}
        loading={props.loading}
        hint={VARIABLE_EMPTY_HINT}
        v-slots={{
          type: ({ row }: any) => (
            <ElTag size="small" type="info">
              {VARIABLE_TYPE_LABEL[row.type] || row.type}
            </ElTag>
          ),
          defaultValue: ({ row }: any) => (
            <span class="break-all text-left font-mono text-xs text-foreground-secondary">{row.defaultValue}</span>
          ),
          origin: ({ row }: any) => (
            <ElTag size="small" type={row.origin === '页面自建' ? 'info' : 'primary'}>
              {row.origin}
            </ElTag>
          ),
        }}
      />
    );
  },
});
