import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElTag } from 'element-plus';
import { Button, Dialog } from '@free-code/ui';
import { DetailInfoGrid } from '@/components/DetailInfo';
import { StatusTag } from '@/components/list';
import { hasAuth } from '@/router/utils/auth';
import type { MetricSuggestionVO } from '@/api';
import {
  METRIC_SUGGESTION_STATUS_LABEL,
  METRIC_SUGGESTION_STATUS_TAG,
  metricConfidenceLevel,
} from '../../../../constants';
import { detailPreClass, sectionHintClass, sectionTitleClass } from '../../../../styles';

export default defineComponent({
  name: 'MetricSuggestionEvidenceDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    row: { type: Object as PropType<MetricSuggestionVO | null>, default: null },
  },
  emits: ['update:modelValue', 'create', 'openSourceDocument'],
  setup(props, { emit }) {
    return () => {
      const row = props.row;
      const level = row ? metricConfidenceLevel(row.confidence) : null;
      return (
        <Dialog
          modelValue={props.modelValue}
          title="候选详情"
          width="680px"
          contentHeight="56vh"
          onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        >
          {{
            default: () =>
              row ? (
                <div class="flex flex-col gap-4">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="text-[17px] font-semibold leading-6 text-foreground-emphasis">{row.name}</span>
                    {row.unitHint ? (
                      <ElTag size="small" type="info">
                        {row.unitHint}
                      </ElTag>
                    ) : null}
                    <StatusTag
                      value={row.status}
                      labels={METRIC_SUGGESTION_STATUS_LABEL}
                      types={METRIC_SUGGESTION_STATUS_TAG}
                    />
                  </div>

                  <DetailInfoGrid
                    items={[
                      {
                        label: '来源文档',
                        value: row.documentTitle || row.documentId,
                        title: row.documentTitle || row.documentId,
                      },
                      {
                        label: '置信度',
                        value: level && row.confidence != null ? `${level.label} / ${row.confidence.toFixed(2)}` : '—',
                      },
                      { label: '出现次数', value: row.frequency == null ? '—' : `${row.frequency} 次` },
                      { label: '文档版本', value: row.docVersion == null ? '—' : `v${row.docVersion}` },
                      { label: '证据切块', value: row.chunkId || '—', title: row.chunkId || undefined },
                      { label: '抽取时间', value: row.createdAt || '—' },
                    ]}
                  />

                  <section class="flex flex-col gap-2">
                    <span class={sectionTitleClass}>证据片段</span>
                    <pre class={detailPreClass}>{row.definitionSnippet || '未保留证据片段'}</pre>
                    <span class={sectionHintClass}>证据来自文档正文，打开来源文档可核对上下文。</span>
                  </section>
                </div>
              ) : null,
            footer: () => (
              <div class="flex items-center justify-between gap-2">
                <Button onClick={() => emit('openSourceDocument')}>打开来源文档</Button>
                <div class="flex items-center gap-2">
                  <Button onClick={() => emit('update:modelValue', false)}>关闭</Button>
                  {row?.status === 'pending' && hasAuth('knowledge:metric:manage') ? (
                    <Button type="primary" onClick={() => emit('create')}>
                      创建指标
                    </Button>
                  ) : null}
                </div>
              </div>
            ),
          }}
        </Dialog>
      );
    };
  },
});
