import { computed, defineComponent, onMounted, ref } from 'vue';
import CircleCheck from '~icons/lucide/circle-check';
import CircleAlert from '~icons/lucide/circle-alert';
import CircleX from '~icons/lucide/circle-x';
import Info from '~icons/lucide/info';
import RefreshCw from '~icons/lucide/refresh-cw';
import Gauge from '~icons/lucide/gauge';
import {
  getGrowthSummaryApi,
  getQualityOverviewApi,
  getRegressionLatestApi,
  type AiEvalApi,
  type GrowthSummary,
  type HealthLevel,
  type QualityOverview,
} from '@/api';
import { Button, TabPanelPage } from '@free-code/ui';
import EmptyState from '@/components/EmptyState';
import { ListPanel, countChipClass, countChipValueClass } from '@/components/list';
import GrowthTrendPanel from '../components/GrowthTrendPanel';
import RangePicker from '../components/RangePicker';
import { switchQualityTab, type QualityTabKey } from './activeTab';
import { formatScore, toPercent } from '../utils';
import { toRunTimeLabel } from '../runLabel';
import {
  kpiStripCellClass,
  kpiStripClass,
  kpiStripValueClass,
  panelFooterTipClass,
  panelSectionClass,
} from '../styles';
import { cn } from '@/utils/cn';

const LEVEL_TONE: Record<HealthLevel, { chip: string; icon: any }> = {
  good: { chip: 'bg-success/10 text-success', icon: CircleCheck },
  warn: { chip: 'bg-warning/10 text-warning', icon: CircleAlert },
  bad: { chip: 'bg-danger/10 text-danger', icon: CircleX },
};

/**
 * 总览：一屏回答「现在到底行不行」。
 *
 * `health.summary` 直接当标题用 —— 用户不该自己读三个数字再判断。
 */
export default defineComponent({
  name: 'AiQualityOverviewTab',
  setup() {
    const days = ref(7);
    const overview = ref<QualityOverview | null>(null);
    /**
     * 最近评测的结论取 `regression/latest`，不再用 `overview.eval` 里的
     * breaking / driftCases / gatePassed —— 那几个字段随结构漂移一起废弃了。
     */
    const regression = ref<AiEvalApi.RegressionLatest | null>(null);
    /**
     * 采用率/覆盖率单独取近 1 天。
     *
     * 埋点 2026-11-27 才上线，长窗口的被 `successCount` 里的历史样本稀释：
     * 同一份数据 days=1 是 87.5%、days=7 是 2.7%。覆盖率衡量「埋点现在跑得怎么样」，
     * 只有短窗口有信息量；放在 7/30 天上会让用户以为埋点没接上。
     * 整张卡共用同一窗口，`adoptedRate × reportingCoverage` 的派生关系才成立。
     */
    const adoptionDaily = ref<GrowthSummary | null>(null);
    const loading = ref(false);
    /** 最近一次「人工触发评测」的结果提示，用于解释 reused=true */
    const loadingTip = ref('');

    const goTab = (tab: QualityTabKey) => switchQualityTab(tab);

    const load = async () => {
      loading.value = true;
      try {
        const [overviewResult, regressionResult, adoptionResult] = await Promise.allSettled([
          getQualityOverviewApi(days.value),
          getRegressionLatestApi(1),
          getGrowthSummaryApi(1),
        ]);
        overview.value = overviewResult.status === 'fulfilled' ? overviewResult.value : null;
        regression.value = regressionResult.status === 'fulfilled' ? regressionResult.value : null;
        adoptionDaily.value = adoptionResult.status === 'fulfilled' ? adoptionResult.value : null;
      } finally {
        loading.value = false;
        loadingTip.value = '';
      }
    };

    onMounted(load);

    const health = computed(() => overview.value?.health ?? null);
    const tone = computed(() => LEVEL_TONE[health.value?.level ?? 'warn']);
    const growth = computed(() => overview.value?.growth ?? null);
    const evalInfo = computed(() => overview.value?.eval ?? null);
    const pending = computed(() => overview.value?.pending ?? null);

    /** 近 24 小时的 adoption；拿不到时回退当前窗口，至少能显示个数 */
    const adoption = computed(() => adoptionDaily.value?.adoption ?? growth.value?.adoption ?? null);
    const adoptionCollected = computed(() => (adoption.value?.reported ?? 0) > 0);
    const adoptionCoverage = computed(() => adoption.value?.reportingCoverage ?? null);
    const adoptionThin = computed(() => adoptionCoverage.value != null && adoptionCoverage.value < 0.1);
    /**
     * 「全部成功生成中的采用占比」= adoptedRate × reportingCoverage。
     *
     * 后端明确：口径只有一个（adoptedRate，分母 reported），这个派生值**不是**另一个口径，
     * 所以不能也叫「采用率」，文案必须写全。两个因子必须来自同一窗口，否则乘出来无意义。
     */
    const adoptionShare = computed(() => {
      const ad = adoption.value;
      if (!ad || ad.adoptedRate == null || ad.reportingCoverage == null) return null;
      return ad.adoptedRate * ad.reportingCoverage;
    });

    const kpis = computed(() => {
      const item = growth.value;
      if (!item) return [];
      return [
        {
          key: 'samples',
          label: '生成次数',
          value: String(item.sampleCount),
          unit: '次',
          hint: `成功 ${item.successCount} · 失败 ${item.failureCount}`,
        },
        {
          key: 'success',
          label: '成功率',
          value: item.successRate == null ? '—' : `${toPercent(item.successRate)}`,
          unit: item.successRate == null ? '' : '%',
          hint: '成功完成 / 尝试',
        },
        {
          key: 'structure',
          label: '结构合法率',
          value: item.structureRate == null ? '—' : `${toPercent(item.structureRate)}`,
          unit: item.structureRate == null ? '' : '%',
          hint: '无校验错误的样本比例',
        },
        {
          key: 'adoption',
          label: '采用率（近 24 小时）',
          value: adoptionCollected.value ? `${toPercent(adoption.value?.adoptedRate ?? 0)}` : '未采集',
          unit: adoptionCollected.value ? '%' : '',
          // 分母是「已上报数」而不是总生成数：样本少时 100% 会被误读，必须标出来源。
          // 覆盖率可能为 null（reported=0 时后端统一返回 null），此时不编造 0%。
          hint: !adoptionCollected.value
            ? '还没接埋点，不是 0%'
            : adoptionThin.value
              ? `仅 ${adoption.value?.reported ?? 0} 次上报 · 全部生成中占 ${toPercent(adoptionShare.value ?? 0)}%`
              : `基于 ${adoption.value?.reported ?? 0} 次上报 · 覆盖 ${toPercent(adoptionCoverage.value ?? 0)}% 的成功生成`,
          tone: adoptionThin.value ? ('warn' as const) : undefined,
        },
      ];
    });

    const latestRegression = computed(() => regression.value?.latest ?? null);

    const usableRate = computed(() => latestRegression.value?.usableRate ?? null);

    const structureRate = computed(() => {
      const point = latestRegression.value;
      if (!point?.schemaValid || !point.totalCases) return null;
      return point.schemaValid / point.totalCases;
    });

    const regressedCount = computed(() => regression.value?.regressed.length ?? 0);
    /** 两次用例集不一致时 0 条退步不代表健康，总览也不能只甩一个 0 */
    const regressionUncomparable = computed(() => regression.value?.partialComparison === true);

    /** 覆盖度不足是最常见的「结论不可信」原因，单独算一句 */
    const coverageHint = computed(() => {
      const item = evalInfo.value;
      if (!item?.hasRun) return '';
      if (item.coverage >= 0.999) return '';
      return `最近一次评测只覆盖 ${Math.round(item.coverage * 100)}% 的用例（${item.totalCases}/${item.caseSetSize}）`;
    });

    return () => (
      <TabPanelPage>
        <ListPanel title="总览" description="现在到底行不行；一屏给结论" icon={Gauge}>
          {{
            badge: () => (
              <span class={countChipClass}>
                近 {days.value} 天 · <span class={countChipValueClass}>{growth.value?.sampleCount ?? 0}</span> 次生成
              </span>
            ),
            actions: () => (
              <>
                <RangePicker modelValue={days.value} onUpdate:modelValue={(value: number) => (days.value = value)} />
                <Button disabled={loading.value} onClick={load}>
                  <RefreshCw class={cn('size-3.5', loading.value && 'animate-spin')} />
                  刷新
                </Button>
              </>
            ),
            default: () =>
              overview.value ? (
                <>
                  {/* 结论条：summary 直接当标题，不让用户自己读数字 */}
                  <section class="flex flex-wrap items-center gap-3 border-b border-border-light px-5 py-4">
                    <span
                      class={cn(
                        'inline-flex size-9 shrink-0 items-center justify-center rounded-full',
                        tone.value.chip,
                      )}
                    >
                      {(() => {
                        const Icon = tone.value.icon;
                        return <Icon class="size-4.5" />;
                      })()}
                    </span>
                    <div class="min-w-0 flex-1">
                      <div class="flex flex-wrap items-center gap-2">
                        <span class="text-[15px] font-semibold leading-6 text-foreground-emphasis">
                          {health.value?.label || '—'}
                        </span>
                        <span class={cn('text-[12.5px] leading-5 text-foreground-secondary')}>
                          {health.value?.summary}
                        </span>
                      </div>
                      {health.value?.issues.length ? (
                        <ul class="m-0 mt-1 flex list-none flex-col gap-0.5 p-0">
                          {health.value.issues.map((issue) => (
                            <li key={issue.key} class="flex items-start gap-1.5 text-[11.5px] leading-4 text-warning">
                              <CircleAlert class="mt-0.5 size-3 shrink-0" />
                              {issue.message}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  </section>

                  <section class={kpiStripClass}>
                    {kpis.value.map((item) => (
                      <div key={item.key} class={kpiStripCellClass}>
                        <span class="min-w-0 truncate text-[11.5px] leading-4 text-foreground-secondary">
                          {item.label}
                        </span>
                        <div class="flex items-baseline gap-1">
                          <span
                            class={cn(
                              kpiStripValueClass,
                              item.tone === 'warn' ? 'text-warning' : 'text-foreground-emphasis',
                            )}
                          >
                            {item.value}
                          </span>
                          {item.unit ? (
                            <span class="text-[11.5px] leading-4 text-foreground-secondary">{item.unit}</span>
                          ) : null}
                        </div>
                        <span class="line-clamp-1 text-[10.5px] leading-4 text-foreground-disabled">{item.hint}</span>
                      </div>
                    ))}
                  </section>

                  <div class={panelSectionClass}>
                    <div class="flex flex-col gap-4">
                      <div class="grid grid-cols-1 gap-4 xl:grid-cols-2">
                        {/* 最近评测 */}
                        <section class="flex flex-col gap-2 rounded-xl border border-border-light bg-background-white p-4">
                          <div class="flex items-center justify-between gap-2">
                            <span class="text-[13px] font-semibold leading-5 text-foreground-emphasis">最近评测</span>
                            <button
                              type="button"
                              class="shrink-0 cursor-pointer border-0 bg-transparent p-0 text-[11.5px] text-primary"
                              onClick={() => goTab('eval')}
                            >
                              去评测 →
                            </button>
                          </div>
                          {evalInfo.value?.hasRun ? (
                            <>
                              <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[12px] leading-5 text-foreground-secondary">
                                <span>
                                  可用率{' '}
                                  <span class="font-semibold tabular-nums text-foreground-emphasis">
                                    {usableRate.value == null ? '—' : `${toPercent(usableRate.value)}%`}
                                  </span>
                                </span>
                                <span>
                                  结构通过率{' '}
                                  <span class="font-semibold tabular-nums text-foreground-emphasis">
                                    {structureRate.value == null ? '—' : `${toPercent(structureRate.value)}%`}
                                  </span>
                                </span>
                                <span>
                                  覆盖{' '}
                                  <span class="font-semibold tabular-nums text-foreground-emphasis">
                                    {Math.round(evalInfo.value.coverage * 100)}%
                                  </span>
                                </span>
                                <span>
                                  退步
                                  <span
                                    class={cn(
                                      'ml-1 font-semibold tabular-nums',
                                      regressedCount.value > 0 ? 'text-danger' : 'text-foreground-emphasis',
                                    )}
                                  >
                                    {regressionUncomparable.value ? '—' : regressedCount.value}
                                  </span>
                                </span>
                              </div>
                              <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] leading-4 text-foreground-disabled">
                                <span>
                                  {toRunTimeLabel(latestRegression.value?.generatedAt ?? evalInfo.value.generatedAt) ||
                                    latestRegression.value?.runId ||
                                    evalInfo.value.runId ||
                                    '—'}
                                </span>
                                {latestRegression.value && latestRegression.value.observationGaps
                                  ? `观察项 ${latestRegression.value.observationGaps}（不影响成败）`
                                  : null}
                                {regressionUncomparable.value ? (
                                  <span class="text-warning">本次与上次用例不同，无法比较退步</span>
                                ) : null}
                              </div>
                              {coverageHint.value ? (
                                <p class="m-0 flex items-start gap-1.5 text-[11px] leading-4 text-warning">
                                  <CircleAlert class="mt-0.5 size-3 shrink-0" />
                                  {coverageHint.value}
                                </p>
                              ) : null}
                            </>
                          ) : (
                            <p class="m-0 text-[11.5px] leading-4 text-foreground-disabled">
                              还没有跑过评测。去「评测」页点一下就能跑，不需要命令行。
                            </p>
                          )}
                        </section>

                        {/* 待处理 */}
                        <section class="flex flex-col gap-2 rounded-xl border border-border-light bg-background-white p-4">
                          <div class="flex items-center justify-between gap-2">
                            <span class="text-[13px] font-semibold leading-5 text-foreground-emphasis">待处理</span>
                            <button
                              type="button"
                              class="shrink-0 cursor-pointer border-0 bg-transparent p-0 text-[11.5px] text-primary"
                              onClick={() => goTab('evolve')}
                            >
                              去自成长 →
                            </button>
                          </div>
                          <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[12px] leading-5 text-foreground-secondary">
                            <span>
                              <span class="font-semibold tabular-nums text-foreground-emphasis">
                                {pending.value?.suggestions ?? 0}
                              </span>{' '}
                              条改进建议
                            </span>
                            {pending.value?.activeTask ? (
                              <span class="text-primary">
                                评测任务跑 {pending.value.activeTask.progress}%
                                <span class="ml-1 text-[11px] text-foreground-disabled">
                                  {/* stageText 优先：stage 是英文枚举，直接显示会看到 ab_candidate 这种值 */}
                                  {pending.value.activeTask.stageText || pending.value.activeTask.stage}
                                </span>
                              </span>
                            ) : (
                              <span class="text-foreground-disabled">当前没有评测任务在跑</span>
                            )}
                          </div>
                          {pending.value?.recentTasks.length ? (
                            <div class="flex flex-col gap-0.5 text-[11px] leading-4 text-foreground-disabled">
                              {pending.value.recentTasks.slice(0, 2).map((task) => (
                                <span key={task.taskId}>
                                  {toRunTimeLabel(task.createdAt) || '—'} · {task.mode} · {task.status}
                                  {task.runId ? ` · ${task.runId}` : ''}
                                </span>
                              ))}
                            </div>
                          ) : null}
                        </section>
                      </div>

                      <GrowthTrendPanel
                        trend={{
                          windowDays: days.value,
                          sampleCount: growth.value?.sampleCount ?? 0,
                          points: overview.value.trend,
                          fingerprintChanged: growth.value?.fingerprintChanged ?? null,
                        }}
                        loading={loading.value}
                      />
                    </div>
                  </div>

                  <div class={panelFooterTipClass}>
                    <span class="inline-flex items-center gap-1">
                      <Info class="size-3.5" />
                      生成 {growth.value?.sampleCount ?? 0} 次 · 成功率{' '}
                      {growth.value?.successRate == null ? '—' : `${toPercent(growth.value.successRate)}%`}
                      {growth.value?.avgWarnings == null ? '' : ` · 平均告警 ${formatScore(growth.value.avgWarnings)}`}
                    </span>
                  </div>
                </>
              ) : loading.value ? null : (
                <div class="flex flex-1 items-center justify-center py-16">
                  <EmptyState description="总览加载失败" hint="稍后点「刷新」重试；这不影响其它页签。" />
                </div>
              ),
          }}
        </ListPanel>
      </TabPanelPage>
    );
  },
});
