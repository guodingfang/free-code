import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import type { LinkItem } from '@/api';
import { Button } from '@free-code/ui';
import DetailGridPanel from '@/components/DetailGridPanel';
import { DateTimeText } from '@/components/list';
import StaleTag from '../../../../components/StaleTag';
import { LINK_TYPE_LABEL } from '../../../../constants';
import { monoTextClass, mutedClass } from '../../../../styles';
import { linkColumns, targetTypeLabel } from '../constants';

export default defineComponent({
  name: 'DocumentLinksPanel',
  props: {
    links: { type: Array as PropType<LinkItem[]>, default: () => [] },
    loading: { type: Boolean, default: false },
  },
  emits: ['unbind'],
  setup(props, { emit }) {
    return () => (
      <DetailGridPanel
        columns={linkColumns}
        data={props.links}
        loading={props.loading}
        height={320}
        padded={false}
        hint="暂无关联记录"
      >
        {{
          targetName: ({ row }: { row: LinkItem }) => (
            <div class="flex flex-col gap-0.5">
              <span>{row.targetName || row.targetId}</span>
              <span class={mutedClass}>
                {targetTypeLabel(row.targetType)} · {row.targetId}
              </span>
            </div>
          ),
          linkType: ({ row }: { row: LinkItem }) => LINK_TYPE_LABEL[row.linkType] || row.linkType,
          stale: ({ row }: { row: LinkItem }) => <StaleTag stale={row.stale} staleReason={row.staleReason} />,
          evidenceChunkId: ({ row }: { row: LinkItem }) => (
            <span class={monoTextClass}>{row.evidenceChunkId || '—'}</span>
          ),
          createdAt: ({ row }: { row: LinkItem }) => <DateTimeText value={row.createdAt} />,
          action: ({ row }: { row: LinkItem }) => (
            <Button link type="danger" onClick={() => emit('unbind', row)}>
              解除
            </Button>
          ),
        }}
      </DetailGridPanel>
    );
  },
});
