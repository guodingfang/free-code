import { computed, defineComponent, onMounted, ref } from 'vue';
import { ElTag, ElTooltip } from 'element-plus';
import Activity from '~icons/lucide/activity';
import CircleCheck from '~icons/lucide/circle-check';
import CircleX from '~icons/lucide/circle-x';
import Clock from '~icons/lucide/clock';
import FlaskConical from '~icons/lucide/flask-conical';
import Gauge from '~icons/lucide/gauge';
import ListChecks from '~icons/lucide/list-checks';
import RefreshCw from '~icons/lucide/refresh-cw';
import ShieldCheck from '~icons/lucide/shield-check';
import type { ITableColumn } from '@free-code/plugins/vxe-grid';
import { getDriftLatestApi, getDriftTrendApi, type AiEvalApi } from '@/api';
import { Button, Page } from '@free-code/ui';
import { ListTable, RowTitle } from '@/components/list';
import EmptyState from '@/components/EmptyState';
import { cn } from '@/utils/cn';
import { formatClockTime } from '@/utils/time';
import DriftTrendPanel from './components/DriftTrendPanel';
import BaselinePanel from './components/BaselinePanel';
import CaseDetailDialog from './components/CaseDetailDialog';
import ConceptHint from './components/ConceptHint';
import { CONCEPT_HELP } from './concepts';
import { formatScore, toPercent } from './utils';
import {
  caseTableWrapClass,
  contentClass,
  heroActionsClass,
  heroClass,
  heroContentClass,
  heroDescClass,
  heroIconClass,
  heroMainClass,
  heroMetaClass,
  heroTitleClass,
  heroTitleRowClass,
  panelBodyClass,
  panelCardClass,
  panelDescClass,
  panelHeaderClass,
  panelHeaderMainClass,
  panelIconClass,
  panelTitleClass,
  refreshButtonClass,
  statCardClass,
  statChipClass,
  statGridClass,
  statHintClass,
  statLabelClass,
  statTopClass,
  statUnitClass,
  statValueClass,
  statValueRowClass,
} from './styles';

const TREND_LIMIT = 20;

// vxe 只认列上声明的 slots.default，字段名同名不会自动接管；漏写就退化成原始值
const caseColumns: ITableColumn[] = [
  { field: 'caseId', title: '用例', minWidth: 160, slots: { default: 'caseId' } },
  { field: 'driftScore', title: '漂移分', width: 110, align: 'right', slots: { default: 'driftScore' } },
  { field: 'stable', title: '稳定性', width: 100, slots: { default: 'stable' } },
  { field: 'breaking', title: '破坏性变更', width: 140, align: 'right', slots: { default: 'breaking' } },
  { field: 'warnings', title: '告警', width: 90, align: 'right', slots: { default: 'warnings' } },
  { field: 'passed', title: '结果', width: 100, slots: { default: 'passed' } },
];

export default defineComponent({
  name: 'AiQuality',
  setup() {
    const latest = ref<AiEvalApi.DriftRunLatest | null>(null);
    const trend = ref<AiEvalApi.DriftTrendPoint[]>([]);
    const loading = ref(true);
    /** 最近一次成功拉数的时间，页头显示「更新于 HH:mm」 */
    const updatedAt = ref<Date | null>(null);
    const detailVisible = ref(false);
    const selectedCase = ref<AiEvalApi.DriftCaseSummary | null>(null);

    const load = async () => {
      loading.value = true;
      try {
        // latest 是页面主数据；trend 即使失败也不该让概览整块空着
        const [latestResult, trendResult] = await Promise.allSettled([
          getDriftLatestApi(),
          getDriftTrendApi(TREND_LIMIT),
        ]);
        latest.value = latestResult.status === 'fulfilled' ? latestResult.value : null;
        trend.value = trendResult.status === 'fulfilled' ? trendResult.value : [];
        updatedAt.value = new Date();
      } finally {
        loading.value = false;
      }
    };

    const updatedLabel = computed(() => (updatedAt.value ? formatClockTime(updatedAt.value) : ''));

    const statCards = computed(() => {
      const run = latest.value;
      if (!run) return [];
      return [
        {
          key: 'schema',
          label: 'Schema 通过率',
          value: `${toPercent(run.schemaRate)}`,
          unit: '%',
          hint: `${run.schemaPassed} / ${run.schemaTotal} 个用例通过结构校验`,
          help: CONCEPT_HELP.schemaRate,
          icon: ShieldCheck,
          tone: 'primary',
        },
        {
          key: 'apply',
          label: '应用通过率',
          value: `${toPercent(run.applyRate)}`,
          unit: '%',
          hint: `${run.applyPassed} / ${run.applyTotal} 个用例可应用`,
          help: CONCEPT_HELP.applyRate,
          icon: CircleCheck,
          tone: 'success',
        },
        {
          key: 'stable',
          label: '稳定用例',
          value: `${run.stable}`,
          unit: `/ ${run.totalCases}`,
          hint: `破坏性 ${run.breaking} · 已知 ${run.knownBreaking}`,
          help: CONCEPT_HELP.stableCases,
          icon: FlaskConical,
          tone: 'primary',
        },
        {
          key: 'drift',
          label: '平均漂移分',
          value: formatScore(run.avgDriftScore),
          unit: '',
          hint: `告警用例 ${run.warningCases}`,
          help: CONCEPT_HELP.driftScore,
          icon: Gauge,
          tone: 'primary',
        },
      ];
    });

    const openDetail = (row: AiEvalApi.DriftCaseSummary) => {
      selectedCase.value = row;
      detailVisible.value = true;
    };

    onMounted(load);

    return () => (
      <Page v-loading={loading.value} element-loading-text="加载中…">
        <div class={contentClass}>
          <header class={heroClass}>
            <div class={heroContentClass}>
              <div class={heroMainClass}>
                <span class={heroIconClass}>
                  <Activity class="size-5.5" />
                </span>
                <div class="min-w-0">
                  <div class={heroTitleRowClass}>
                    <h2 class={heroTitleClass}>生成质量</h2>
                    <span class={heroMetaClass}>
                      <Clock class="size-3" />
                      {loading.value ? '正在同步' : updatedLabel.value ? `更新于 ${updatedLabel.value}` : '尚未同步'}
                    </span>
                  </div>
                  <p class={heroDescClass}>最近一次基线的 Schema / 应用通过率与漂移情况</p>
                </div>
              </div>
              <div class={heroActionsClass}>
                <Button class={refreshButtonClass} disabled={loading.value} onClick={load}>
                  <RefreshCw class={cn('size-3.5', loading.value && 'animate-spin')} />
                  刷新
                </Button>
              </div>
            </div>
          </header>

          {latest.value ? (
            <>
              <section class={statGridClass}>
                {statCards.value.map((card) => {
                  const Icon = card.icon;
                  return (
                    <div key={card.key} class={statCardClass}>
                      <div class={statTopClass}>
                        <span
                          class={cn(
                            statChipClass,
                            card.tone === 'success' ? 'bg-success/10 text-success' : 'bg-primary/10 text-primary',
                          )}
                        >
                          <Icon class="size-4" />
                        </span>
                        <span class={cn(statLabelClass, 'min-w-0')}>{card.label}</span>
                        <ConceptHint content={card.help} />
                      </div>
                      <div class={statValueRowClass}>
                        <span class={statValueClass}>{card.value}</span>
                        {card.unit ? <span class={statUnitClass}>{card.unit}</span> : null}
                      </div>
                      <div class={statHintClass}>{card.hint}</div>
                    </div>
                  );
                })}
              </section>

              <div class="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <DriftTrendPanel points={trend.value} loading={loading.value} />
                <BaselinePanel latest={latest.value} />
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
                      <p class={panelDescClass}>
                        共 {latest.value.cases.length} 个用例，点击行查看 breaking / warnings / info
                      </p>
                    </div>
                  </div>
                  <span class={heroMetaClass}>基线 {latest.value.runId}</span>
                </header>
                <div class={cn(panelBodyClass, 'min-h-0')}>
                  <div class={caseTableWrapClass}>
                    <ListTable
                      columns={caseColumns}
                      data={latest.value.cases}
                      loading={loading.value}
                      onRowClick={openDetail}
                      cellSlots={{
                        caseId: ({ row }: any) => (
                          <RowTitle title={row.caseId} subtitle={row.allowedBreaking ? '允许破坏' : ''}>
                            {{
                              icon: () =>
                                row.passed ? (
                                  <CircleCheck class="size-3.5 text-success" />
                                ) : (
                                  <CircleX class="size-3.5 text-danger" />
                                ),
                            }}
                          </RowTitle>
                        ),
                        driftScore: ({ row }: any) => (
                          <span class="text-[13px] font-semibold tabular-nums text-foreground-emphasis">
                            {formatScore(row.driftScore)}
                          </span>
                        ),
                        stable: ({ row }: any) => (
                          <ElTag size="small" type={row.stable ? 'success' : 'warning'}>
                            {row.stable ? '稳定' : '漂移'}
                          </ElTag>
                        ),
                        breaking: ({ row }: any) => (
                          <span class="inline-flex items-center gap-1.5">
                            <span
                              class={cn(
                                'text-[13px] font-semibold tabular-nums',
                                row.effectiveBreaking > 0 ? 'text-danger' : 'text-foreground-secondary',
                              )}
                            >
                              {row.effectiveBreaking}
                            </span>
                            {row.allowedBreaking ? (
                              <ElTooltip content={CONCEPT_HELP.allowedBreaking} placement="top">
                                <ElTag size="small" type="info">
                                  允许
                                </ElTag>
                              </ElTooltip>
                            ) : null}
                          </span>
                        ),
                        warnings: ({ row }: any) => (
                          <span
                            class={cn(
                              'text-[13px] tabular-nums',
                              row.warnings > 0 ? 'font-semibold text-warning' : 'text-foreground-secondary',
                            )}
                          >
                            {row.warnings}
                          </span>
                        ),
                        passed: ({ row }: any) => (
                          <ElTag size="small" type={row.passed ? 'success' : 'danger'}>
                            {row.passed ? '通过' : '未通过'}
                          </ElTag>
                        ),
                      }}
                    />
                  </div>
                </div>
              </section>
            </>
          ) : !loading.value ? (
            <section class={cn(panelCardClass, 'items-center justify-center py-16')}>
              <EmptyState description="还没有生成基线" hint="后端跑完一次评测后，这里会显示通过率、趋势与用例明细" />
            </section>
          ) : null}
        </div>

        <CaseDetailDialog
          v-model={detailVisible.value}
          runId={latest.value?.runId ?? ''}
          caseId={selectedCase.value?.caseId ?? ''}
          summary={selectedCase.value}
        />
      </Page>
    );
  },
});
