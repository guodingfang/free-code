import { computed, defineComponent, ref, watch } from 'vue';
import History from '~icons/lucide/history';
import { getMemoryUsagesApi, type MemoryUsageRecord, type MemoryUsages } from '@/api';
import EmptyState from '@/components/EmptyState';
import RangePicker from './RangePicker';
import { cn } from '@/utils/cn';

const SOURCE_LABEL: Record<string, string> = {
  user: '用户',
  eval: '评测',
  unknown: '未知',
};

const SOURCE_CLASS: Record<string, string> = {
  user: 'bg-primary/10 text-primary',
  eval: 'bg-warning/10 text-warning',
  unknown: 'bg-background-active text-foreground-secondary',
};

function sourceLabel(source: string): string {
  return SOURCE_LABEL[source] ?? source;
}

/**
 * 最近命中：最近哪些生成用到了哪些记忆（`ai_gen_metrics.lessonIds`）。
 *
 * 口径：只统计**实际记在 metric 上的注入** —— 注入开关关闭或埋点写入失败都不会出现，
 * 所以「没有记录」不等于「没有命中」。读取失败时 `total/hitTotal=null`，显示「取不到」而不是 0。
 */
export default defineComponent({
  name: 'AiQualityMemoryUsagesPanel',
  props: {
    /** 父级刷新台账时递增：记忆被删/恢复后标题与状态也要跟着变 */
    revision: { type: Number, default: 0 },
  },
  setup(props) {
    const days = ref(30);
    const loading = ref(false);
    const failed = ref(false);
    const data = ref<MemoryUsages | null>(null);

    const load = async () => {
      loading.value = true;
      try {
        const result = await getMemoryUsagesApi(days.value, 20);
        data.value = result;
        failed.value = result.unavailable;
      } catch {
        data.value = null;
        failed.value = true;
      } finally {
        loading.value = false;
      }
    };

    watch(
      () => [days.value, props.revision] as const,
      () => void load(),
      { immediate: true },
    );

    const unavailable = computed(() => failed.value || data.value?.unavailable === true);
    const total = computed(() => data.value?.total ?? null);
    const hitTotal = computed(() => data.value?.hitTotal ?? null);
    const usages = computed<MemoryUsageRecord[]>(() => data.value?.usages ?? []);

    const sourceSummary = computed(() => {
      if (unavailable.value || !data.value) return '';
      const bySource = data.value.bySource;
      const parts = [`用户 ${bySource.user ?? 0}`, `评测 ${bySource.eval ?? 0}`];
      const unknown = Object.entries(bySource)
        .filter(([key]) => key !== 'user' && key !== 'eval')
        .reduce((sum, [, count]) => sum + count, 0);
      if (unknown > 0) parts.push(`未知 ${unknown}`);
      return `（${parts.join(' / ')}）`;
    });

    return () => (
      <section class="flex shrink-0 flex-col gap-2 rounded-xl border border-border-light bg-background-white p-4">
        <div class="flex flex-wrap items-center gap-2">
          <History class="size-3.5 shrink-0 text-foreground-disabled" />
          <span class="text-[13px] font-semibold leading-5 text-foreground-emphasis">最近命中</span>
          <span class="text-[11px] leading-4 text-foreground-disabled">
            最近哪些生成用到了哪些记忆；只统计实际记在埋点上的注入
          </span>
          <span class="flex-1" />
          <RangePicker
            modelValue={days.value}
            disabled={loading.value}
            onUpdate:modelValue={(value: number) => (days.value = value)}
          />
        </div>

        {unavailable.value ? (
          <p class="m-0 text-[11.5px] leading-4 text-foreground-disabled">
            取不到命中数据（接口不可读或权限未同步）；这不代表 0 次命中。
          </p>
        ) : data.value ? (
          <>
            <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[12px] leading-5 text-foreground-secondary">
              <span>
                近 {data.value.days} 天 ·{' '}
                <span class="font-semibold tabular-nums text-foreground-emphasis">{total.value ?? '—'}</span>{' '}
                次生成用过记忆
              </span>
              <span>
                共 <span class="font-semibold tabular-nums text-foreground-emphasis">{hitTotal.value ?? '—'}</span>{' '}
                次命中{sourceSummary.value}
              </span>
              {usages.value.length ? (
                <span class="text-[10.5px] leading-4 text-foreground-disabled">
                  显示最近 {usages.value.length} 条
                  {total.value != null && total.value > usages.value.length ? `（窗口内共 ${total.value} 次）` : ''}
                </span>
              ) : null}
            </div>

            {usages.value.length ? (
              <div class="flex max-h-64 flex-col divide-y divide-border-light overflow-y-auto editor-thin-scroll">
                {usages.value.map((usage, index) => (
                  <div key={usage.messageId || `${usage.createdAt}-${index}`} class="flex flex-col gap-1 py-2">
                    <div class="flex flex-wrap items-center gap-2 text-[10.5px] leading-4 text-foreground-disabled">
                      <span class="tabular-nums text-foreground-secondary">{usage.createdAt || '—'}</span>
                      {usage.scene ? <span class="font-mono">{usage.scene}</span> : null}
                      <span
                        class={cn(
                          'rounded px-1.5 py-px font-medium',
                          SOURCE_CLASS[usage.source] ?? SOURCE_CLASS.unknown,
                        )}
                      >
                        {sourceLabel(usage.source)}
                      </span>
                      <span class="min-w-0 flex-1 truncate font-mono" title={usage.traceId ?? usage.messageId}>
                        {usage.traceId || usage.messageId || '—'}
                      </span>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5">
                      {usage.items.length ? (
                        usage.items.map((item) => (
                          <span
                            key={`${usage.messageId}-${item.id}`}
                            class={cn(
                              'max-w-full truncate rounded px-1.5 py-px text-[11px] leading-4',
                              item.missing
                                ? 'bg-background-active text-foreground-disabled'
                                : 'bg-primary/5 text-foreground-secondary',
                            )}
                            title={item.missing ? '该记忆已被删除（埋点里仍保留了 id）' : item.title}
                          >
                            {item.missing || !item.title ? '（已删除）' : item.title}
                          </span>
                        ))
                      ) : (
                        <span class="text-[10.5px] leading-4 text-foreground-disabled">（无记忆明细）</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div class="flex items-center justify-center py-4">
                <EmptyState
                  description="窗口内没有记录到记忆命中"
                  hint="没有记录不等于没有命中：注入开关关闭或埋点写入失败也不会出现在这里。"
                />
              </div>
            )}
          </>
        ) : loading.value ? null : null}
      </section>
    );
  },
});
