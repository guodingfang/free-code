import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElEmpty, ElTag } from 'element-plus';
import type { DocumentChunk } from '@/api';
import { Button } from '@free-code/ui';
import {
  CHUNK_TYPE_LABEL,
  CHUNK_TYPE_TAG,
  EMBEDDING_CHUNK_STATUS_LABEL,
  EMBEDDING_CHUNK_STATUS_TAG,
} from '../../../../constants';
import { monoTextClass, mutedClass } from '../../../../styles';
import { panelScrollClass } from '@/style/detail-layout';
import DetailPager from './DetailPager';
import { usePagedScroll } from './usePagedScroll';

export default defineComponent({
  name: 'DocumentChunksPanel',
  props: {
    list: { type: Array as PropType<DocumentChunk[]>, default: () => [] },
    loading: { type: Boolean, default: false },
    total: { type: Number, default: 0 },
    page: { type: Number, default: 1 },
    pageSize: { type: Number, default: 20 },
    expandedIds: { type: Object as PropType<Set<string>>, required: true },
  },
  emits: ['pageChange', 'pageSizeChange', 'toggle', 'copy', 'openPage'],
  setup(props, { emit }) {
    const scrollRef = usePagedScroll(
      () => props.page,
      () => props.pageSize,
    );

    return () => (
      <div class="flex h-full min-h-0 flex-col gap-3">
        <div ref={scrollRef} v-loading={props.loading} class={[panelScrollClass, 'flex flex-col gap-2']}>
          {props.list.map((chunk) => {
            const expanded = props.expandedIds.has(chunk.id);
            const longText = chunk.textLen > 280 || chunk.text.length > 280;
            return (
              <div key={chunk.id} class="flex flex-col gap-2.5 rounded-base border border-border-light p-3.5">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="rounded-sm bg-background-subtle px-1.5 py-0.5 font-mono text-[11px] leading-4 text-foreground-secondary">
                    #{chunk.chunkNo}
                  </span>
                  <ElTag size="small" type={CHUNK_TYPE_TAG[chunk.chunkType] || 'info'}>
                    {CHUNK_TYPE_LABEL[chunk.chunkType] || chunk.chunkType}
                  </ElTag>
                  {chunk.embeddingStatus && chunk.embeddingStatus !== 'done' ? (
                    <ElTag size="small" type={EMBEDDING_CHUNK_STATUS_TAG[chunk.embeddingStatus] || 'info'}>
                      {EMBEDDING_CHUNK_STATUS_LABEL[chunk.embeddingStatus] || chunk.embeddingStatus}
                    </ElTag>
                  ) : null}
                  <span class={monoTextClass}>{chunk.headingPath || '—'}</span>
                  {chunk.pageStart != null ? (
                    <Button
                      link
                      type="primary"
                      title="在原页中查看这一段"
                      onClick={() => emit('openPage', chunk.pageStart as number)}
                    >
                      {chunk.pageEnd != null && chunk.pageEnd !== chunk.pageStart
                        ? `第 ${chunk.pageStart}-${chunk.pageEnd} 页`
                        : `第 ${chunk.pageStart} 页`}
                    </Button>
                  ) : null}
                  <span class={mutedClass}>{chunk.textLen} 字符</span>
                  {chunk.truncated ? (
                    <ElTag size="small" type="warning">
                      已截断
                    </ElTag>
                  ) : null}
                  {chunk.metricCodes?.map((code) => (
                    <ElTag key={code} size="small" type="info">
                      {code}
                    </ElTag>
                  ))}
                  <span class="flex-1" />
                  <Button link type="primary" onClick={() => emit('copy', chunk)}>
                    复制
                  </Button>
                  {longText ? (
                    <Button link onClick={() => emit('toggle', chunk.id)}>
                      {expanded ? '收起' : '展开'}
                    </Button>
                  ) : null}
                </div>
                <pre
                  class={[
                    'm-0 rounded-base bg-background-subtle/40 px-3 py-2.5 whitespace-pre-wrap wrap-break-word font-mono text-xs leading-[1.6] text-foreground',
                    expanded || !longText ? '' : 'max-h-40 overflow-hidden',
                  ]}
                >
                  {chunk.text}
                </pre>
                {!expanded && longText ? (
                  <div class="text-[11px] leading-4 text-foreground-secondary">正文已折叠，点击「展开」查看全文</div>
                ) : null}
              </div>
            );
          })}
          {!props.list.length && !props.loading ? <ElEmpty description="暂无切块" /> : null}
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
