import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElTag } from 'element-plus';
import DetailGridPanel from '@/components/DetailGridPanel';
import { DICT_EMPTY_HINT, dictColumns } from '../../constants';

interface PageDictRow {
  dictType: string;
  dictTypeName: string;
  itemCount: number;
  origin: string;
  description: string;
}

/** 页面字典分区（只读）：内嵌条目与引用条目的来源分开显示 */
export default defineComponent({
  name: 'PageDictsPanel',
  props: {
    list: { type: Array as PropType<PageDictRow[]>, required: true },
    loading: { type: Boolean, default: false },
  },
  setup(props) {
    return () => (
      <DetailGridPanel
        columns={dictColumns}
        data={props.list}
        loading={props.loading}
        hint={DICT_EMPTY_HINT}
        v-slots={{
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
