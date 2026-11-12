import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElTag } from 'element-plus';
import type { LinkItem } from '@/api';
import { Button } from '@free-code/ui';
import DetailGridPanel from '@/components/DetailGridPanel';
import { ENV_LABEL, ENV_TAG } from '../../../../constants';
import { monoTextClass, mutedClass } from '../../../../styles';
import StaleTag from '../../../../components/StaleTag';
import { dataSourceLinkColumns } from '../constants';

export default defineComponent({
  name: 'MetricDataSourcesPanel',
  props: {
    links: { type: Array as PropType<LinkItem[]>, default: () => [] },
    loading: { type: Boolean, default: false },
    canManage: { type: Boolean, default: true },
  },
  emits: ['unbind'],
  setup(props, { emit }) {
    return () => (
      <DetailGridPanel
        class="flex-1"
        columns={dataSourceLinkColumns}
        data={props.links}
        loading={props.loading}
        padded={false}
        hint="暂无数据源绑定"
      >
        {{
          targetName: ({ row }: { row: LinkItem }) => (
            <div class="flex flex-col gap-0.5">
              <span>{row.targetName || row.targetId}</span>
              <span class={mutedClass}>{row.targetId}</span>
            </div>
          ),
          env: ({ row }: { row: LinkItem }) =>
            row.env ? (
              <ElTag size="small" type={ENV_TAG[row.env] || 'info'}>
                {ENV_LABEL[row.env] || row.env}
              </ElTag>
            ) : (
              '—'
            ),
          fieldMappings: ({ row }: { row: LinkItem }) =>
            row.fieldMappings?.length ? (
              <div class="flex flex-col gap-0.5">
                {row.fieldMappings.map((mapping) => (
                  <span class={monoTextClass}>
                    {mapping.sourcePath} → {mapping.metricField}
                    {mapping.transform ? ` (${mapping.transform})` : ''}
                  </span>
                ))}
              </div>
            ) : (
              '—'
            ),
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
