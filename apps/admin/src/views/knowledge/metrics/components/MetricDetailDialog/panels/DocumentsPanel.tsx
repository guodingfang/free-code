import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import type { LinkItem } from '@/api';
import { Button } from '@free-code/ui';
import DetailGridPanel from '@/components/DetailGridPanel';
import { LINK_TYPE_LABEL } from '../../../../constants';
import { mutedClass } from '../../../../styles';
import StaleTag from '../../../../components/StaleTag';
import { documentLinkColumns } from '../constants';

export default defineComponent({
  name: 'MetricDocumentsPanel',
  props: {
    links: { type: Array as PropType<LinkItem[]>, default: () => [] },
    loading: { type: Boolean, default: false },
    canManage: { type: Boolean, default: true },
  },
  emits: ['unbind', 'openDocument'],
  setup(props, { emit }) {
    return () => (
      <DetailGridPanel
        class="flex-1"
        columns={documentLinkColumns}
        data={props.links}
        loading={props.loading}
        padded={false}
        hint="暂无关联文档"
      >
        {{
          targetName: ({ row }: { row: LinkItem }) => (
            <div class="flex min-w-0 flex-col gap-0.5">
              <span
                class="block max-w-full cursor-pointer truncate transition-colors hover:text-primary"
                title={row.targetName || row.targetId}
                onClick={() => emit('openDocument', row)}
              >
                {row.targetName || row.targetId}
              </span>
              <span class={[mutedClass, 'block max-w-full truncate']} title={row.targetId}>
                {row.targetId}
              </span>
            </div>
          ),
          linkType: ({ row }: { row: LinkItem }) => LINK_TYPE_LABEL[row.linkType] || row.linkType,
          evidenceChunkId: ({ row }: { row: LinkItem }) => row.evidenceChunkId || '—',
          stale: ({ row }: { row: LinkItem }) => <StaleTag stale={row.stale} staleReason={row.staleReason} />,
          action: ({ row }: { row: LinkItem }) =>
            props.canManage ? (
              <Button link type="danger" onClick={() => emit('unbind', row)}>
                解除
              </Button>
            ) : null,
        }}
      </DetailGridPanel>
    );
  },
});
