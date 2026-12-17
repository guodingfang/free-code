import { computed, defineComponent, onMounted, ref, watch, type PropType } from 'vue';
import { ElTag } from 'element-plus';
import Activity from '~icons/lucide/activity';
import CircleCheck from '~icons/lucide/circle-check';
import CircleX from '~icons/lucide/circle-x';
import Info from '~icons/lucide/info';
import ListChecks from '~icons/lucide/list-checks';
import LoaderCircle from '~icons/lucide/loader-circle';
import RefreshCw from '~icons/lucide/refresh-cw';
import ShieldCheck from '~icons/lucide/shield-check';
import TriangleAlert from '~icons/lucide/triangle-alert';
import type { ITableColumn } from '@free-code/plugins/vxe-grid';
import { getActiveCaseSetApi, getRegressionCasesApi, getRegressionLatestApi, type AiEvalApi } from '@/api';
import { Button, TabPanelPage } from '@free-code/ui';
import { ListTable, RowTitle, ListPanel, countChipClass } from '@/components/list';
import EmptyState from '@/components/EmptyState';
import { cn } from '@/utils/cn';
import { formatClockTime } from '@/utils/time';
import RegressionTrendPanel from '../components/RegressionTrendPanel';
import RegressionSummaryPanel from '../components/RegressionSummaryPanel';
import RegressionCaseDialog from '../components/RegressionCaseDialog';
import ConceptHint from '../components/ConceptHint';
import { CONCEPT_HELP } from '../concepts';
import { toPercent } from '../utils';
import {
  caseTableWrapClass,
  heroMetaClass,
  kpiStripCellClass,
  kpiStripClass3,
  kpiStripValueClass,
  panelBodyClass,
  panelCardClass,
  panelContentClass,
  panelDescClass,
  panelHeaderClass,
  panelHeaderMainClass,
  panelIconClass,
  panelTitleClass,
} from '../styles';

const TREND_LIMIT = 20;

// vxe 只认列上声明的 slots.default，字段名同名不会自动接管；漏写就退化成原始值
const caseColumns: ITableColumn[] = [
  { field: 'id', title: '用例', minWidth: 180, slots: { default: 'id' } },
  { field: 'usable', title: '可用性', width: 110, slots: { default: 'usable' } },
  { field: 'schemaValid', title: '结构校验', width: 110, slots: { default: 'schemaValid' } },
  { field: 'renderStatus', title: '渲染', width: 130, slots: { default: 'renderStatus' } },
  { field: 'hardFailures', title: '硬失败项', width: 110, align: 'right', slots: { default: 'hardFailures' } },
  { field: 'observations', title: '观察项', width: 110, align: 'right', slots: { default: 'observations' } },
];

/** 渲染结论的四态文案；`not_run` 与 `null` 都归「未验证」 */
const RENDER_STATUS_TEXT: Record<string, string> = {
  passed: '渲染通过',
  failed: '渲染失败',
  inconclusive: '无结论',
  not_run: '未验证',
};

const RENDER_STATUS_TAG: Record<string, 'success' | 'danger' | 'warning' | 'info'> = {
  passed: 'success',
  failed: 'danger',
  inconclusive: 'warning',
  not_run: 'info',
};

function renderTextOf(status: AiEvalApi.RenderStatus | null): string {
  return status ? (RENDER_STATUS_TEXT[status] ?? '未验证') : '未验证';
}

function renderTagOf(status: AiEvalApi.RenderStatus | null): 'success' | 'danger' | 'warning' | 'info' {
  return status ? (RENDER_STATUS_TAG[status] ?? 'info') : 'info';
}

/**
 * 可用率回归（原「基线漂移」）。
 *
 * 漂移比的是「schema 结构快照变没变」，模型换个等价接口也会被判成破坏性变更，
 * 与「页面能不能用」直接冲突；后端因此删掉了漂移、改比可用率：
 *
 * - `usableRate` = 结构合法 + 有数据来源 + 真渲染通过（用户能不能用）
 * - `schemaValid / totalCases` = 结构通过率（能不能编译）
 *
 * 两者不是同一个量的改名，必须分开显示：结构 100% 而可用率 0% 正是要暴露的问题。
 */
export default defineComponent({
  name: 'AiQualityRegressionTab',
  props: {
    /** 父级传入的分段控件：放在标题位，避免标题与分段各占一行 */
    titleExtra: { type: Function as PropType<() => any>, default: undefined },
    /** 面板级操作条（跑评测）：渲染在标题下方、内容上方 */
    bannerExtra: { type: Function as PropType<() => any>, default: undefined },
  },
  setup(props) {
    const data = ref<AiEvalApi.RegressionLatest | null>(null);
    const cases = ref<AiEvalApi.RegressionCase[]>([]);
    const casesLoading = ref(false);
    /** 生效用例集条数：用来判断「本次是不是只跑了一个子集」 */
    const activeCaseCount = ref(0);
    const caseSetLoaded = ref(false);
    const loading = ref(true);
    const updatedAt = ref<Date | null>(null);
    const detailVisible = ref(false);
    const selectedCase = ref<AiEvalApi.RegressionCase | null>(null);

    const loadCases = async (runId: string) => {
      if (!runId) {
        cases.value = [];
        return;
      }
      casesLoading.value = true;
      try {
        cases.value = await getRegressionCasesApi(runId);
      } catch {
        // 明细失败不影响汇总：页面上还有趋势与结论
        cases.value = [];
      } finally {
        casesLoading.value = false;
      }
    };

    const load = async () => {
      loading.value = true;
      try {
        const [regressionResult, caseSetResult] = await Promise.allSettled([
          getRegressionLatestApi(TREND_LIMIT),
          getActiveCaseSetApi(),
        ]);
        activeCaseCount.value = caseSetResult.status === 'fulfilled' ? (caseSetResult.value?.sampleCount ?? 0) : 0;
        caseSetLoaded.value = caseSetResult.status === 'fulfilled';
        data.value = regressionResult.status === 'fulfilled' ? regressionResult.value : null;
        updatedAt.value = new Date();
        await loadCases(data.value?.latest?.runId ?? '');
      } finally {
        loading.value = false;
      }
    };

    onMounted(load);
    watch(
      () => props.titleExtra,
      () => undefined,
    );

    const updatedLabel = computed(() => (updatedAt.value ? formatClockTime(updatedAt.value) : ''));

    const latest = computed(() => data.value?.latest ?? null);
    const usableRate = computed(() => latest.value?.usableRate ?? null);
    /** 结构通过率 = schemaValid / totalCases，与可用率是两个不同的量 */
    const structureRate = computed(() => {
      const point = latest.value;
      if (!point?.schemaValid || !point.totalCases) return null;
      return point.schemaValid / point.totalCases;
    });

    /**
     * 本次只跑了用例集的子集（单条调试跑）。
     * 这时可用率只覆盖那几条，不提示会被读成整集结论。
     */
    const partialRun = computed(() => {
      const total = latest.value?.totalCases ?? 0;
      if (!total || !activeCaseCount.value) return false;
      return total < activeCaseCount.value;
    });

    /**
     * 用例没有区分度：题库不足 3 道题，或可用率恒为 100%。
     * 这时评测结论无法区分「能力提升」与「题目太简单」。
     */
    const noDiscrimination = computed(() => {
      if (!latest.value) return false;
      if (caseSetLoaded.value && activeCaseCount.value < 3) return true;
      return usableRate.value != null && usableRate.value >= 1;
    });

    const statCards = computed(() => {
      const point = latest.value;
      if (!point) return [];
      return [
        {
          key: 'usable',
          label: '可用率',
          // 老 run 没有这个指标：显示「—」而不是 0，否则看起来像可用率崩了
          value: usableRate.value == null ? '—' : `${toPercent(usableRate.value)}`,
          unit: usableRate.value == null ? '' : '%',
          hint:
            usableRate.value == null
              ? '迁移前的评测没有采集可用率'
              : `${point.usable} / ${point.totalCases} 条可用（结构合法 + 有数据来源 + 真渲染通过）`,
          help: CONCEPT_HELP.usableRate,
          icon: ShieldCheck,
          tone: 'primary' as const,
        },
        {
          key: 'structure',
          label: '结构通过率',
          value: structureRate.value == null ? '—' : `${toPercent(structureRate.value)}`,
          unit: structureRate.value == null ? '' : '%',
          hint:
            structureRate.value == null
              ? '本次没有拿回结构校验计数'
              : `${point.schemaValid} / ${point.totalCases} 条通过结构校验（能不能编译）`,
          help: CONCEPT_HELP.structureRateEval,
          icon: CircleCheck,
          tone: 'primary' as const,
        },
        {
          key: 'regressed',
          label: '退步用例',
          value: String(data.value?.regressed.length ?? 0),
          unit: '条',
          hint:
            (data.value?.fixed.length ?? 0) > 0
              ? `另有 ${data.value?.fixed.length} 条比上次修好了`
              : '与上次相比从可用变成不可用的用例',
          help: CONCEPT_HELP.regressed,
          icon: Activity,
          tone: (data.value?.regressed.length ?? 0) > 0 ? ('danger' as const) : ('primary' as const),
        },
      ];
    });

    const openDetail = (row: AiEvalApi.RegressionCase) => {
      selectedCase.value = row;
      detailVisible.value = true;
    };

    return () => (
      <TabPanelPage>
        <ListPanel
          title="可用率回归"
          description="最近一次黄金集评测的可用率与结构通过率；比的是「页面能不能用」，不是结构快照有没有变"
          icon={Activity}
        >
          {{
            titleExtra: () => props.titleExtra?.(),
            banner: () => props.bannerExtra?.(),
            badge: () => (
              <span class={countChipClass}>
                {loading.value ? '正在同步' : updatedLabel.value ? `更新于 ${updatedLabel.value}` : '尚未同步'}
              </span>
            ),
            actions: () => (
              <>
                <Button disabled={loading.value} onClick={load}>
                  <RefreshCw class={cn('size-3.5', loading.value && 'animate-spin')} />
                  刷新
                </Button>
              </>
            ),
            default: () => (
              <>
                <div class="flex shrink-0 items-start gap-1.5 border-b border-border-light bg-background-subtle/40 px-5 py-2.5 text-[11.5px] leading-4.5 text-foreground-secondary">
                  <Info class="mt-0.5 size-3.5 shrink-0 text-primary" />
                  <span class="min-w-0 flex-1">
                    可用率 = 结构合法 + 有数据来源 + 真渲染通过；结构通过率只看能不能编译。
                    数据来自黄金集评测，不是线上生成统计；空数据通常代表「还没跑评测」，不代表服务异常。
                  </span>
                </div>

                {data.value?.crossMetricVersion ? (
                  <div class="flex shrink-0 items-start gap-1.5 border-b border-border-light bg-warning/[0.06] px-5 py-2.5 text-[11.5px] leading-4.5 text-warning">
                    <TriangleAlert class="mt-0.5 size-3.5 shrink-0" />
                    <span class="min-w-0 flex-1">
                      相邻两次评测的判定口径不同，可用率不能直接相减 —— 趋势在这里断开，本次也不给退步结论。
                    </span>
                  </div>
                ) : null}

                {partialRun.value ? (
                  <div class="flex shrink-0 items-start gap-1.5 border-b border-border-light bg-warning/[0.06] px-5 py-2.5 text-[11.5px] leading-4.5 text-warning">
                    <TriangleAlert class="mt-0.5 size-3.5 shrink-0" />
                    <span class="min-w-0 flex-1">
                      本次只跑了 {latest.value?.totalCases ?? 0} / {activeCaseCount.value} 条用例， 可用率只覆盖这{' '}
                      {latest.value?.totalCases ?? 0} 条，不代表整集。
                    </span>
                  </div>
                ) : null}

                {noDiscrimination.value ? (
                  <div class="flex shrink-0 items-start gap-1.5 border-b border-border-light bg-warning/[0.06] px-5 py-2.5 text-[11.5px] leading-4.5 text-warning">
                    <TriangleAlert class="mt-0.5 size-3.5 shrink-0" />
                    <span class="min-w-0 flex-1">
                      用例无区分度
                      {caseSetLoaded.value ? `（生效题库仅 ${activeCaseCount.value} 道题，少于 3 条）` : ''}
                      {usableRate.value === 1 ? '：当前可用率恒为 100%，说明题目偏简单' : ''}
                      ，评测结论仅供参考。建议补充有难度的用例或查看题库健康度。
                    </span>
                  </div>
                ) : null}

                {latest.value && latest.value.renderInconclusive > 0 ? (
                  <div class="flex shrink-0 items-start gap-1.5 border-b border-border-light bg-warning/[0.06] px-5 py-2.5 text-[11.5px] leading-4.5 text-warning">
                    <Info class="mt-0.5 size-3.5 shrink-0" />
                    <span class="min-w-0 flex-1">
                      本次有 {latest.value.renderInconclusive} 条因环境原因无法判断渲染
                      （评测环境没有业务后端）。这是「没测出结论」，不算失败。
                    </span>
                  </div>
                ) : null}

                {latest.value && data.value ? (
                  <>
                    <section class={kpiStripClass3}>
                      {statCards.value.map((card) => {
                        const Icon = card.icon;
                        return (
                          <div key={card.key} class={kpiStripCellClass}>
                            <div class="flex items-center gap-1.5">
                              <Icon class="size-3.5 shrink-0 text-foreground-disabled" />
                              <span class="min-w-0 truncate text-[11.5px] leading-4 text-foreground-secondary">
                                {card.label}
                              </span>
                              <ConceptHint content={card.help} />
                            </div>
                            <div class="flex items-baseline gap-1">
                              <span
                                class={cn(
                                  kpiStripValueClass,
                                  card.tone === 'danger' ? 'text-danger' : 'text-foreground-emphasis',
                                )}
                              >
                                {card.value}
                              </span>
                              {card.unit ? (
                                <span class="text-[11.5px] leading-4 text-foreground-secondary">{card.unit}</span>
                              ) : null}
                            </div>
                            <span class="line-clamp-1 text-[10.5px] leading-4 text-foreground-disabled">
                              {card.hint}
                            </span>
                          </div>
                        );
                      })}
                    </section>

                    <div class={panelContentClass}>
                      <div class="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                        <RegressionTrendPanel
                          points={data.value.points}
                          loading={loading.value}
                          crossMetricVersion={data.value.crossMetricVersion}
                        />
                        <RegressionSummaryPanel data={data.value} />
                      </div>

                      <section class={panelCardClass}>
                        <header class={panelHeaderClass}>
                          <div class={panelHeaderMainClass}>
                            <span class={panelIconClass}>
                              <ListChecks class="size-4" />
                            </span>
                            <div class="min-w-0">
                              <div class="flex min-w-0 items-center gap-1">
                                <h3 class={panelTitleClass}>用例明细</h3>
                                <ConceptHint content={CONCEPT_HELP.cases} />
                              </div>
                              <p class={panelDescClass}>共 {cases.value.length} 条用例，点击行查看硬失败项与观察项</p>
                            </div>
                          </div>
                          <span class={heroMetaClass}>本次 {latest.value.runId}</span>
                        </header>
                        <div class={cn(panelBodyClass, 'min-h-0')}>
                          <div class={caseTableWrapClass}>
                            <ListTable
                              columns={caseColumns}
                              data={cases.value}
                              loading={casesLoading.value}
                              onRowClick={openDetail}
                              cellSlots={{
                                id: ({ row }: any) => (
                                  <RowTitle title={row.id}>
                                    {{
                                      icon: () =>
                                        row.usable ? (
                                          <CircleCheck class="size-3.5 text-success" />
                                        ) : (
                                          <CircleX class="size-3.5 text-danger" />
                                        ),
                                    }}
                                  </RowTitle>
                                ),
                                usable: ({ row }: any) => (
                                  <ElTag size="small" type={row.usable ? 'success' : 'danger'}>
                                    {row.usable ? '可用' : '不可用'}
                                  </ElTag>
                                ),
                                schemaValid: ({ row }: any) => (
                                  <ElTag size="small" type={row.schemaValid ? 'success' : 'danger'} effect="plain">
                                    {row.schemaValid ? '通过' : '未通过'}
                                  </ElTag>
                                ),
                                renderStatus: ({ row }: any) => (
                                  <ElTag size="small" type={renderTagOf(row.renderStatus)} effect="plain">
                                    {renderTextOf(row.renderStatus)}
                                  </ElTag>
                                ),
                                hardFailures: ({ row }: any) => {
                                  // 后端已按判定口径算好硬失败项，不要自己拿 failed 去减 observations
                                  const count = row.failedHardChecks.length;
                                  return (
                                    <span
                                      class={cn(
                                        'text-[13px] tabular-nums',
                                        count > 0 ? 'font-semibold text-danger' : 'text-foreground-secondary',
                                      )}
                                    >
                                      {count}
                                    </span>
                                  );
                                },
                                observations: ({ row }: any) => (
                                  <span class="text-[13px] tabular-nums text-foreground-secondary">
                                    {row.observations.length}
                                  </span>
                                ),
                              }}
                            />
                          </div>
                        </div>
                      </section>
                    </div>
                  </>
                ) : loading.value ? (
                  <div class="flex flex-1 items-center justify-center gap-2 py-16 text-[12px] text-foreground-secondary">
                    <LoaderCircle class="size-4 animate-spin" />
                    正在读取评测结果…
                  </div>
                ) : (
                  <section class={cn(panelCardClass, 'items-center justify-center py-16')}>
                    <EmptyState
                      description="还没有评测结果"
                      hint="用上方「开始评测」跑一次；跑完这里会显示可用率与结构通过率。这是研发质量看板，不是业务数据。"
                    />
                  </section>
                )}
              </>
            ),
          }}
        </ListPanel>

        <RegressionCaseDialog
          v-model={detailVisible.value}
          detail={selectedCase.value}
          runId={latest.value?.runId ?? ''}
        />
      </TabPanelPage>
    );
  },
});
