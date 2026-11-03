import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElTag } from 'element-plus';
import DetailGridPanel from '@/components/DetailGridPanel';
import { STYLE_SET_STATUS_LABEL, styleSetColumns } from '../../constants';

interface PageStyleSetRow {
  order: number;
  id: string;
  name: string;
  code: string;
  status: string;
  description: string;
}

/** 页面级样式集分区（只读）：undefined 与 [] 的语义不同，空状态文案由外层传入 */
export default defineComponent({
  name: 'PageStyleSetsPanel',
  props: {
    list: { type: Array as PropType<PageStyleSetRow[]>, required: true },
    loading: { type: Boolean, default: false },
    hint: { type: String, default: '' },
  },
  setup(props) {
    return () => (
      <DetailGridPanel
        columns={styleSetColumns}
        data={props.list}
        loading={props.loading}
        hint={props.hint}
        v-slots={{
          status: ({ row }: any) => (
            <ElTag
              size="small"
              type={row.status === 'enabled' ? 'success' : row.status === 'missing' ? 'danger' : 'info'}
            >
              {STYLE_SET_STATUS_LABEL[row.status] || row.status}
            </ElTag>
          ),
        }}
      />
    );
  },
});
