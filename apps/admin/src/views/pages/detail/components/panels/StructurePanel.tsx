import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import DetailGridPanel from '@/components/DetailGridPanel';
import { STRUCTURE_EMPTY_HINT, structureColumns } from '../../constants';
import type { PageStructureRow } from '../../types';

/** 页面结构分区（只读）：按元素树深度缩进展示组件层级 */
export default defineComponent({
  name: 'PageStructurePanel',
  props: {
    list: { type: Array as PropType<PageStructureRow[]>, required: true },
    loading: { type: Boolean, default: false },
  },
  setup(props) {
    return () => (
      <DetailGridPanel
        columns={structureColumns}
        data={props.list}
        loading={props.loading}
        hint={STRUCTURE_EMPTY_HINT}
        v-slots={{
          name: ({ row }: any) => (
            <span
              class="inline-flex min-w-0 items-center gap-1.5 text-left text-[13px] text-foreground-emphasis"
              style={{ paddingLeft: `${row.depth * 16}px` }}
            >
              {row.depth > 0 && <span class="text-foreground-disabled">└</span>}
              <span class="truncate">{row.name || row.type}</span>
            </span>
          ),
          id: ({ row }: any) => <span class="font-mono text-xs text-foreground-secondary">{row.id}</span>,
        }}
      />
    );
  },
});
