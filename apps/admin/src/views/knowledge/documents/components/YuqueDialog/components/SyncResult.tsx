import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElAlert, ElTag } from 'element-plus';
import { fieldHintClass, mutedClass, sectionTitleClass } from '../../../../styles';
import type { YuqueSyncOutcome, YuqueSyncTotals } from '../yuqueSyncProgress';

const OUTCOME_TAG: Record<YuqueSyncOutcome, { label: string; type: 'success' | 'warning' }> = {
  done: { label: '同步完成', type: 'success' },
  /** 跳过是能力边界（数据表 / 白板永不可导出），不是失败，不能染成红色 */
  skipped: { label: '完成（含跳过）', type: 'success' },
  partial: { label: '部分成功', type: 'warning' },
  incomplete: { label: '未跑完', type: 'warning' },
};

const renderStat = (label: string, value: number, danger = false) => (
  <div class="flex flex-col gap-0.5 rounded-base bg-background-subtle/60 px-3 py-2.5">
    <span class="text-[11px] leading-4 text-foreground-secondary">{label}</span>
    <span
      class={[
        'text-[16px] font-semibold leading-6 tabular-nums',
        danger && value > 0 ? 'text-danger' : 'text-foreground-emphasis',
      ]}
    >
      {value}
    </span>
  </div>
);

const renderDetailList = (title: string, lines: string[], danger: boolean) => (
  <div class="flex flex-col gap-1.5">
    <span class={sectionTitleClass}>{title}</span>
    <div
      class={[
        'max-h-40 overflow-auto rounded-base border p-2.5 font-mono text-[11px] leading-5 text-foreground',
        danger ? 'border-danger/30 bg-danger/5' : 'border-border-light bg-background-subtle/40',
      ]}
    >
      {lines.map((line, index) => (
        <div key={index}>{line}</div>
      ))}
    </div>
  </div>
);

export default defineComponent({
  name: 'YuqueSyncResult',
  props: {
    totals: { type: Object as PropType<YuqueSyncTotals>, required: true },
    outcome: { type: String as PropType<YuqueSyncOutcome>, required: true },
  },
  setup(props) {
    return () => {
      const totals = props.totals;
      const tag = OUTCOME_TAG[props.outcome];
      return (
        <div class="flex flex-col gap-4">
          <div class="flex flex-wrap items-center gap-2">
            <ElTag size="small" type={tag.type}>
              {tag.label}
            </ElTag>
            {totals.namespace ? (
              <span class="text-[13px] font-medium text-foreground-emphasis">{totals.namespace}</span>
            ) : null}
            <span class={mutedClass}>
              耗时 {(totals.costMs / 1000).toFixed(1)}s{totals.batches > 1 ? ` · ${totals.batches} 批` : ''}
            </span>
          </div>

          <div class="grid grid-cols-3 gap-2 md:grid-cols-6">
            {renderStat('处理', totals.scanned)}
            {renderStat('新建', totals.created)}
            {renderStat('更新', totals.updated)}
            {renderStat('未变', totals.unchanged)}
            {renderStat('跳过', totals.skipped)}
            {renderStat('失败', totals.failed, true)}
          </div>

          {/* scanned 是批次内处理数：不说清 total 会被误读成「整棵子树只有这么多篇」 */}
          <span class={fieldHintClass}>
            子树内共 {totals.total} 篇。跳过指语雀侧的数据表 / 电子表格 / 白板或正文为空，属能力边界，不是失败。
          </span>

          {totals.archived > 0 ? (
            <div class="rounded-base border border-border-light bg-background-subtle/40 px-3 py-2 text-[12px] leading-5 text-foreground">
              本次归档 {totals.archived} 篇：完整同步中未出现的文档已置为归档，版本与切块保留。
            </div>
          ) : null}

          {props.outcome === 'incomplete' ? (
            <ElAlert
              type="warning"
              showIcon={false}
              title="还有文档未同步"
              description={
                totals.nextStart != null
                  ? `已处理到游标 ${totals.nextStart}，可再次点击「开始同步」继续。`
                  : '本次未取得续扫游标，可再次同步继续处理剩余文档。'
              }
            />
          ) : null}

          {totals.skipped > 0 && totals.skips.length ? renderDetailList('跳过明细', totals.skips, false) : null}
          {totals.failed > 0 && totals.errors.length ? renderDetailList('失败明细', totals.errors, true) : null}
          {totals.detailsTruncated ? <span class={fieldHintClass}>明细已截断，仅展示前若干条</span> : null}

          {totals.jobId ? (
            <span class={mutedClass}>任务 {totals.jobId} 已记录，可在「任务记录」按 yuque_sync 查看。</span>
          ) : null}
        </div>
      );
    };
  },
});
