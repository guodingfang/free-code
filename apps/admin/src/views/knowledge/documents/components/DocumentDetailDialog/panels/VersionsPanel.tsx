import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElTag, ElTooltip } from 'element-plus';
import type { DocumentVersion } from '@/api';
import { Button } from '@free-code/ui';
import DetailGridPanel from '@/components/DetailGridPanel';
import { DateTimeText } from '@/components/list';
import { INGEST_STATUS_LABEL, INGEST_STATUS_TAG } from '../../../../constants';
import DetailPager from './DetailPager';
import { versionColumns } from '../constants';

export default defineComponent({
  name: 'DocumentVersionsPanel',
  props: {
    list: { type: Array as PropType<DocumentVersion[]>, default: () => [] },
    loading: { type: Boolean, default: false },
    total: { type: Number, default: 0 },
    page: { type: Number, default: 1 },
    pageSize: { type: Number, default: 10 },
    currentVersion: { type: Number, default: 0 },
  },
  emits: ['pageChange', 'pageSizeChange', 'showChunks'],
  setup(props, { emit }) {
    return () => (
      <div class="flex h-full min-h-0 flex-col gap-3">
        <div class="min-h-0 flex-1">
          <DetailGridPanel
            columns={versionColumns}
            data={props.list}
            loading={props.loading}
            height="100%"
            padded={false}
            hint="暂无版本"
          >
            {{
              version: ({ row }: { row: DocumentVersion }) => (
                <span class="inline-flex items-center gap-1.5">
                  <span class="font-medium">v{row.version}</span>
                  {row.version === props.currentVersion ? (
                    <ElTag size="small" type="primary">
                      当前
                    </ElTag>
                  ) : null}
                </span>
              ),
              ingestStatus: ({ row }: { row: DocumentVersion }) => {
                const tag = (
                  <ElTag size="small" type={INGEST_STATUS_TAG[row.ingestStatus] || 'info'}>
                    {INGEST_STATUS_LABEL[row.ingestStatus] || row.ingestStatus}
                  </ElTag>
                );
                return row.ingestStatus === 'failed' && row.errorMessage ? (
                  <ElTooltip content={row.errorMessage} placement="top">
                    <span class="cursor-help">{tag}</span>
                  </ElTooltip>
                ) : (
                  tag
                );
              },
              operator: ({ row }: { row: DocumentVersion }) => row.operator || row.operatorId || '—',
              createdAt: ({ row }: { row: DocumentVersion }) => <DateTimeText value={row.createdAt} />,
              action: ({ row }: { row: DocumentVersion }) => (
                <Button link type="primary" onClick={() => emit('showChunks', row.version)}>
                  查看切块
                </Button>
              ),
            }}
          </DetailGridPanel>
        </div>
        <DetailPager
          page={props.page}
          total={props.total}
          pageSize={props.pageSize}
          onPageChange={(page: number) => emit('pageChange', page)}
          onPageSizeChange={(size: number) => emit('pageSizeChange', size)}
        />
      </div>
    );
  },
});
