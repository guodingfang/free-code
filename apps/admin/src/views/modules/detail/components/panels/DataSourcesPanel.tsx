import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElTag } from 'element-plus';
import type { DataSource } from '@free-code/types';
import GridPanel from '@/components/DetailGridPanel';
import { DATA_SOURCE_EMPTY_HINT, dataSourceColumns, sourceTypeLabel } from '../../constants';

/** 模块级数据源分区 */
export default defineComponent({
  name: 'ModuleDataSourcesPanel',
  props: {
    list: { type: Array as PropType<DataSource[]>, required: true },
    loading: { type: Boolean, default: false },
  },
  setup(props) {
    return () => (
      <GridPanel
        columns={dataSourceColumns}
        data={props.list}
        loading={props.loading}
        hint={DATA_SOURCE_EMPTY_HINT}
        v-slots={{
          sourceType: ({ row }: any) => <ElTag size="small">{sourceTypeLabel[row.sourceType] || row.sourceType}</ElTag>,
          status: ({ row }: any) => (
            <ElTag size="small" type={row.status === 'enabled' ? 'success' : 'info'}>
              {row.status === 'enabled' ? '启用' : '停用'}
            </ElTag>
          ),
          description: ({ row }: any) => <span class="text-left">{row.description || '—'}</span>,
        }}
      />
    );
  },
});
