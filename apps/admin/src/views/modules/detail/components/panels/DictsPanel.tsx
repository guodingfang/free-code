import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import type { DictItem } from '@free-code/types';
import GridPanel from '@/components/DetailGridPanel';
import { DICT_EMPTY_HINT, dictColumns } from '../../constants';

/** 关联字典分区 */
export default defineComponent({
  name: 'ModuleDictsPanel',
  props: {
    list: { type: Array as PropType<DictItem[]>, required: true },
    loading: { type: Boolean, default: false },
  },
  setup(props) {
    return () => (
      <GridPanel
        columns={dictColumns}
        data={props.list}
        loading={props.loading}
        hint={DICT_EMPTY_HINT}
        v-slots={{
          items: ({ row }: any) => row.items?.length ?? 0,
          remark: ({ row }: any) => <span class="text-left">{row.remark || '—'}</span>,
        }}
      />
    );
  },
});
