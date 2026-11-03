import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElTag } from 'element-plus';
import DetailGridPanel from '@/components/DetailGridPanel';
import { API_EMPTY_HINT, API_METHOD_TAG, API_SOURCE_TYPE_LABEL, apiColumns } from '../../constants';
import type { PageApiRow } from '../../types';

/** 页面接口分区（只读）：接口来自页面 JSON，编辑入口在编辑器的「页面接口」 */
export default defineComponent({
  name: 'PageApisPanel',
  props: {
    list: { type: Array as PropType<PageApiRow[]>, required: true },
    loading: { type: Boolean, default: false },
  },
  setup(props) {
    return () => (
      <DetailGridPanel
        columns={apiColumns}
        data={props.list}
        loading={props.loading}
        hint={API_EMPTY_HINT}
        v-slots={{
          sourceType: ({ row }: any) => (
            <ElTag size="small">{API_SOURCE_TYPE_LABEL[row.sourceType] || row.sourceType}</ElTag>
          ),
          method: ({ row }: any) =>
            row.method === '—' ? (
              <span class="text-foreground-secondary">—</span>
            ) : (
              <ElTag size="small" type={(API_METHOD_TAG[row.method] || 'info') as any}>
                {row.method}
              </ElTag>
            ),
          url: ({ row }: any) => (
            <span class="break-all text-left font-mono text-xs text-foreground-secondary">{row.url}</span>
          ),
          autoLoad: ({ row }: any) =>
            row.autoLoad ? (
              <ElTag size="small" type="success">
                自动
              </ElTag>
            ) : (
              <ElTag size="small" type="info">
                手动
              </ElTag>
            ),
        }}
      />
    );
  },
});
