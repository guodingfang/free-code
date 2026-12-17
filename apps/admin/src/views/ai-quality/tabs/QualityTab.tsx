import { computed, defineComponent, onMounted, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import CircleAlert from '~icons/lucide/circle-alert';
import CircleCheck from '~icons/lucide/circle-check';
import CircleX from '~icons/lucide/circle-x';
import Gauge from '~icons/lucide/gauge';
import RefreshCw from '~icons/lucide/refresh-cw';
import Sparkles from '~icons/lucide/sparkles';
import TriangleAlert from '~icons/lucide/triangle-alert';
import {
  getGrowthSummaryApi,
  getGrowthTrendApi,
  getQualityOverviewApi,
  refreshItemsApi,
  type GrowthSummary,
  type GrowthTrend,
  type HealthLevel,
  type QualityOverview,
} from '@/api';
import { Button, TabPanelPage } from '@free-code/ui';
import EmptyState from '@/components/EmptyState';
import { ListPanel, countChipClass, countChipValueClass } from '@/components/list';
import { hasAuth } from '@/router/utils/auth';
import GrowthTrendPanel from '../components/GrowthTrendPanel';
import RangePicker from '../components/RangePicker';
import { switchQualityTab, type QualityTabKey } from './activeTab';
import AttributionPanel from '../components/panels/AttributionPanel';
import DiagnosticsFold from '../components/panels/DiagnosticsFold';
import IssuePathsPanel from '../components/panels/IssuePathsPanel';
import KnowledgePanel from '../components/panels/KnowledgePanel';
import NotCollectedHint from '../components/panels/NotCollectedHint';
import OutcomeBreakdown from '../components/panels/OutcomeBreakdown';
import { formatScore, toPercent } from '../utils';
import { panelFooterTipClass, panelSectionClass, tabChipWarnClass } from '../styles';
import { cn } from '@/utils/cn';

const LEVEL_TONE: Record<HealthLevel, { chip: string; icon: any }> = {
  good: { chip: 'bg-success/10 text-success', icon: CircleCheck },
  warn: { chip: 'bg-warning/10 text-warning', icon: CircleAlert },
  bad: { chip: 'bg-danger/10 text-danger', icon: CircleX },
};

/**
 * 质量（原「成长趋势」）。
 *
 * 口径要点：
 * - `sampleCount` 是**尝试数**（含失败），所以要配一个「成功率」；
 * - 「零校验错误率」（原「结构合法率」）度量的不是请求成功，是结构校验通过；
 * - 契约类问题（PROP_TYPE / UNKNOWN_PROP）是 warning 不是 error，所以还要看「警示率」；
 * - 「平均自修轮数」换成「一次成型率」：轮数读不出结论，比率能读出来；
 * - 采用率 `reported === 0` 时显示「未采集」，**不能显示 0%**（会被读成质量灾难）；
 * - 空态用 `sampleCount === 0` 判定，比率字段为 `null` 时不要当 0。
 */
export default defineComponent({
  name: 'AiQualityQualityTab',
  setup() {
    const days = ref(30);
    const summary = ref<GrowthSummary | null>(null);
    const trend = ref<GrowthTrend | null>(null);
    /** 原总览的健康度摘要，现在搬到质量页顶部；只取 `health` */
    const overview = ref<QualityOverview | null>(null);
    const loading = ref(false);
    /** 收入记忆：挖掘失败签名 → items 候选（写操作，需要 manage 权限） */
    const importing = ref(false);
    const canManage = computed(() => hasAuth('ai:eval:manage'));

    const hasSamples = computed(() => (summary.value?.sampleCount ?? 0) > 0);

    /** 页签切换走共享 ref，不经过路由 */
    const goTab = (tab: QualityTabKey) => switchQualityTab(tab);

    const load = async () => {
      loading.value = true;
      try {
        // 概览与趋势互不阻塞：趋势失败不该让指标条整块空着
        const [summaryResult, trendResult, overviewResult] = await Promise.allSettled([
          getGrowthSummaryApi(days.value),
          // 趋势必须跟页面上的时间范围一致：选「近 7 天」却画 30 天，等于把标题和图表说成两件事
          getGrowthTrendApi(days.value),
          getQualityOverviewApi(days.value),
        ]);
        summary.value = summaryResult.status === 'fulfilled' ? summaryResult.value : null;
        trend.value = trendResult.status === 'fulfilled' ? trendResult.value : null;
        overview.value = overviewResult.status === 'fulfilled' ? overviewResult.value : null;
      } finally {
        loading.value = false;
      }
    };

    onMounted(load);
    watch(days, load);

    const importIntoGrowth = async () => {
      if (importing.value) return;
      importing.value = true;
      try {
        // 挖掘窗口跟随页面上的时间范围：看着 7 天的图却把 30 天的失败汇进去，对不上号
        const result = await refreshItemsApi(days.value);
        if (!result) return;
        /**
         * 这次操作**只产规则项**（`scope=rules`），不产候选题 —— 两条链路都叫「候选」是历史遗留。
         * 另外挖掘是**去重**的：同一个失败签名已经在台账里就只归正证据，不会重复新建，
         * 所以「面板上有问题」不等于「收入会有新增」。
         */
        const head =
          result.created > 0
            ? `新增 ${result.created} 条待处理记忆，在「记忆 → 待处理」里等人确认后才注入`
            : result.clusters > 0
              ? `这次触及 ${result.clusters} 个失败签名，它们在台账里都已经有规则了（本次归正 ${result.refreshed} 条证据），同一签名不会重复新建`
              : `近 ${result.windowDays} 天没有失败签名，没有可收入的内容`;
        const pending = result.pendingAfter == null ? '' : `；待处理规则项共 ${result.pendingAfter} 条`;
        const candidates =
          result.candidatesAfter != null && result.candidatesAfter > 0
            ? `。另有 ${result.candidatesAfter} 条候选题待审，在「评测 → 候选」`
            : '';
        if (result.created > 0) ElMessage.success(`${head}${pending}${candidates}。`);
        // 没有新增时说「信息」而不是「成功」：避免看起来像什么都没发生
        else ElMessage.info(`${head}${pending}${candidates}。`);
      } finally {
        importing.value = false;
      }
    };

    const ratioText = (value: number | null | undefined) => (value == null ? '—' : `${toPercent(value)}`);

    const adoptionCollected = computed(() => (summary.value?.adoption.reported ?? 0) > 0);
    const health = computed(() => overview.value?.health ?? null);
    const tone = computed(() => LEVEL_TONE[health.value?.level ?? 'warn']);
    const thinSample = computed(() => {
      const count = summary.value?.sampleCount;
      return count != null && count > 0 && count < 30;
    });

    /**
     * 健康度摘要（原总览）放在顶部给结论；这里主体看变化与归因：
     * 趋势图 + 归因 + 知识传导 + 诊断。
     *
     * 唯一保留的当前值是「一次成型率」：它是这次改版新加的指标，
     * 且没有对应趋势图，放这里作为趋势的注解。
     */
    const headline = computed(() => {
      const item = summary.value;
      if (!item) return null;
      return {
        firstPassRate: item.firstPassRate,
        sampleCount: item.sampleCount,
        successRate: item.successRate,
      };
    });

    const diagnostics = computed(() => {
      const item = summary.value;
      if (!item) return [];
      return [
        {
          key: 'warnings',
          label: '平均告警',
          value: item.avgWarnings == null ? '—' : formatScore(item.avgWarnings),
          hint: '警告不阻断应用，但提示结构或字段可能有问题',
        },
        {
          key: 'propType',
          label: '类型问题率',
          value: ratioText(item.propTypeRate),
          hint: '出现 PROP_TYPE（属性类型写错）的比例',
        },
        {
          key: 'repair',
          label: '平均自修轮数',
          value: item.avgRepairRounds == null ? '—' : formatScore(item.avgRepairRounds),
          hint: '偏高说明模型对组件契约遵循度不足',
        },
      ];
    });

    return () => (
      <TabPanelPage>
        <ListPanel title="质量" description="线上真实用户生成的质量走势，不是评测" icon={Sparkles}>
          {{
            badge: () => (
              <span class={countChipClass}>
                近 {summary.value?.windowDays ?? days.value} 天 ·{' '}
                <span class={countChipValueClass}>{summary.value?.sampleCount ?? 0}</span> 次生成
              </span>
            ),
            actions: () => (
              <>
                {summary.value?.fingerprintChanged ? (
                  <span class={tabChipWarnClass}>
                    <TriangleAlert class="size-3" />
                    生成条件已变更
                  </span>
                ) : null}
                <RangePicker modelValue={days.value} onUpdate:modelValue={(value: number) => (days.value = value)} />
                <Button disabled={loading.value} onClick={load}>
                  <RefreshCw class={cn('size-3.5', loading.value && 'animate-spin')} />
                  刷新
                </Button>
              </>
            ),
            default: () => (
              <>
                {health.value ? (
                  <section class="flex shrink-0 flex-wrap items-start gap-3 border-b border-border-light px-5 py-3.5">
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
                          {health.value.label || '—'}
                        </span>
                        <span class="text-[12.5px] leading-5 text-foreground-secondary">{health.value.summary}</span>
                      </div>
                      {health.value.issues.length ? (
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
                ) : null}

                {hasSamples.value ? (
                  <>
                    <section class="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-1 border-b border-border-light px-5 py-2.5 text-[11.5px] leading-4 text-foreground-secondary">
                      <span>
                        窗口内{' '}
                        <span class="font-semibold tabular-nums text-foreground-emphasis">
                          {headline.value?.sampleCount ?? 0}
                        </span>{' '}
                        次生成
                      </span>
                      <span>
                        成功率{' '}
                        <span class="font-semibold tabular-nums text-foreground-emphasis">
                          {headline.value?.successRate == null ? '—' : `${toPercent(headline.value.successRate)}%`}
                        </span>
                      </span>
                      <span>
                        一次成型率{' '}
                        <span class="font-semibold tabular-nums text-foreground-emphasis">
                          {headline.value?.firstPassRate == null ? '—' : `${toPercent(headline.value.firstPassRate)}%`}
                        </span>
                      </span>
                      <span class="text-foreground-disabled">这里看变化与归因</span>
                    </section>

                    <div class={panelSectionClass}>
                      <div class="flex flex-col gap-4">
                        {thinSample.value ? (
                          <p class="m-0 flex items-start gap-1.5 text-[11.5px] leading-4 text-warning">
                            <TriangleAlert class="mt-0.5 size-3.5 shrink-0" />
                            样本不足（窗口内 {summary.value?.sampleCount ?? 0} 次生成，少于 30 条），趋势仅供参考。
                          </p>
                        ) : null}
                        <GrowthTrendPanel trend={trend.value} loading={loading.value} />

                        {adoptionCollected.value ? null : (
                          <NotCollectedHint text="采用率还没有数据：编辑器保存时会自动上报，需要真实用户走一次「AI 生成 → 应用到画布 → 保存」。" />
                        )}

                        <div class="grid grid-cols-1 gap-4 xl:grid-cols-2">
                          <OutcomeBreakdown
                            outcomes={summary.value!.outcomes}
                            failureCount={summary.value!.failureCount}
                          />
                          <AttributionPanel
                            attribution={summary.value!.attribution}
                            structureRate={summary.value!.structureRate}
                            successCount={summary.value!.successCount}
                            onJump={goTab}
                          />
                        </div>

                        <div class="grid grid-cols-1 gap-4 xl:grid-cols-2">
                          <IssuePathsPanel
                            items={summary.value!.topIssuePaths}
                            signatures={summary.value!.topIssueSignatures}
                            onJump={goTab}
                            onImport={canManage.value ? () => void importIntoGrowth() : undefined}
                            importing={importing.value}
                          />
                          <KnowledgePanel knowledge={summary.value!.knowledge} />
                        </div>

                        <DiagnosticsFold items={diagnostics.value} />
                      </div>
                    </div>

                    <div class={panelFooterTipClass}>
                      <span class="inline-flex items-center gap-1">
                        <Gauge class="size-3.5" />
                        只看页面类场景（scene=page_）；评测流量默认排除
                      </span>
                      <span>
                        生成条件指纹{' '}
                        <span class="font-mono text-foreground-secondary">{summary.value?.fingerprint || '—'}</span>
                      </span>
                      <span>一个指标如果连续两个月不变，它就已经不是指标——要么删、要么降级为诊断</span>
                    </div>
                  </>
                ) : loading.value ? null : (
                  <div class="flex flex-1 items-center justify-center py-16">
                    <EmptyState
                      description="窗口内没有生成记录"
                      hint="质量数据来自线上真实生成，需要用户实际用过 AI 生成后才会有点。这不是服务异常。"
                    />
                  </div>
                )}
              </>
            ),
          }}
        </ListPanel>
      </TabPanelPage>
    );
  },
});
