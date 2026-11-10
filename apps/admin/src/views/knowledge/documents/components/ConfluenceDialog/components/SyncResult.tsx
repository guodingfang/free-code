import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElAlert, ElTag } from 'element-plus';
import type { ConfluenceSyncResult } from '@/api';
import { fieldHintClass, mutedClass, sectionTitleClass } from '../../../../styles';

const renderStat = (label: string, value: number) => (
  <div class="flex flex-col gap-0.5 rounded-base bg-background-subtle/60 px-3 py-2.5">
    <span class="text-[11px] leading-4 text-foreground-secondary">{label}</span>
    <span class="text-[16px] font-semibold leading-6 tabular-nums text-foreground-emphasis">{value}</span>
  </div>
);

export default defineComponent({
  name: 'ConfluenceSyncResult',
  props: {
    result: { type: Object as PropType<ConfluenceSyncResult>, required: true },
  },
  setup(props) {
    return () => {
      const result = props.result;
      return (
        <div class="flex flex-col gap-4">
          <div class="flex flex-wrap items-center gap-2">
            <ElTag size="small" type={result.failed > 0 ? 'warning' : 'success'}>
              {result.failed > 0 ? '部分成功' : '同步完成'}
            </ElTag>
            <span class="text-[13px] font-medium text-foreground-emphasis">空间 {result.spaceKey}</span>
            <span class={mutedClass}>耗时 {(result.costMs / 1000).toFixed(1)}s</span>
          </div>

          <div class="grid grid-cols-3 gap-2 md:grid-cols-5">
            {renderStat('扫描', result.scanned)}
            {renderStat('新建', result.created)}
            {renderStat('更新', result.updated)}
            {renderStat('未变', result.unchanged)}
            {renderStat('失败', result.failed)}
          </div>

          {result.archived > 0 ? (
            <div class="rounded-base border border-border-light bg-background-subtle/40 px-3 py-2 text-[12px] leading-5 text-foreground">
              本次归档 {result.archived} 篇：完整同步中未出现的文档已置为归档，版本与切块保留。
            </div>
          ) : null}

          {result.truncated ? (
            <ElAlert
              type="info"
              showIcon={false}
              title="还有页面未同步"
              description={
                result.nextStart != null
                  ? `本次已处理到游标 ${result.nextStart}，按「继续同步」会从该位置往下扫描；续扫不会归档本次未出现的页面。`
                  : '本次已达处理上限，可再次同步继续处理剩余页面。'
              }
            />
          ) : null}

          {result.failed > 0 ? (
            <div class="flex flex-col gap-1.5">
              <span class={sectionTitleClass}>失败明细</span>
              <div class="max-h-40 overflow-auto rounded-base border border-border-light bg-background-subtle/40 p-2.5 font-mono text-[11px] leading-5 text-foreground">
                {result.errors.map((line, index) => (
                  <div key={index}>{line}</div>
                ))}
              </div>
              {result.errorsTruncated ? <span class={fieldHintClass}>仅展示前 50 条</span> : null}
            </div>
          ) : null}

          <div class={mutedClass}>任务 {result.jobId} 已记录，可在「任务记录」按 confluence_sync 查看。</div>
        </div>
      );
    };
  },
});
