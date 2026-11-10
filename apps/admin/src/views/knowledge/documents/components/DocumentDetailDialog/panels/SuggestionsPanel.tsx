import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElEmpty, ElPagination, ElTag } from 'element-plus';
import type { MetricSuggestionVO } from '@/api';
import { metricConfidenceLevel } from '../../../../constants';
import { mutedClass } from '../../../../styles';

export default defineComponent({
  name: 'DocumentSuggestionsPanel',
  props: {
    list: { type: Array as PropType<MetricSuggestionVO[]>, default: () => [] },
    loading: { type: Boolean, default: false },
    total: { type: Number, default: 0 },
    page: { type: Number, default: 1 },
    pageSize: { type: Number, default: 10 },
    currentVersion: { type: Number, default: 0 },
  },
  emits: ['pageChange'],
  setup(props, { emit }) {
    return () => (
      <div class="flex flex-col gap-3">
        <div v-loading={props.loading} class="flex flex-col gap-2">
          {props.list.map((item) => {
            const level = metricConfidenceLevel(item.confidence);
            return (
              <div key={item.id} class="flex flex-col gap-2 rounded-base border border-border-light p-3.5">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="text-[13px] font-medium text-foreground-emphasis">{item.name}</span>
                  {item.unitHint ? (
                    <ElTag size="small" type="info">
                      {item.unitHint}
                    </ElTag>
                  ) : null}
                  {item.frequency != null ? <span class={mutedClass}>出现 {item.frequency} 次</span> : null}
                  <span class="flex-1" />
                  {level ? (
                    <ElTag size="small" type={level.type}>
                      {level.label} · {item.confidence?.toFixed(2)}
                    </ElTag>
                  ) : null}
                </div>
                <span class="text-[12px] leading-5 text-foreground">{item.definitionSnippet || '未保留证据片段'}</span>
                <span class="text-[11px] leading-4 text-foreground-secondary">
                  证据切块 {item.chunkId || '—'} · 版本 v{item.docVersion ?? props.currentVersion ?? '—'}
                </span>
              </div>
            );
          })}
          {!props.list.length && !props.loading ? (
            <ElEmpty description="暂无待建指标，上传或重新抽取后自动识别" />
          ) : null}
        </div>
        <div class="flex justify-end">
          <ElPagination
            currentPage={props.page}
            pageSize={props.pageSize}
            total={props.total}
            layout="total, prev, pager, next"
            onCurrent-change={(page: number) => emit('pageChange', page)}
          />
        </div>
      </div>
    );
  },
});
