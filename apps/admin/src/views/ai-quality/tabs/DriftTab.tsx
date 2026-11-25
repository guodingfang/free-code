import { computed, defineComponent, onMounted, ref, type PropType } from 'vue';
import { ElMessage, ElTag, ElTooltip } from 'element-plus';
import Activity from '~icons/lucide/activity';
import Info from '~icons/lucide/info';
import TriangleAlert from '~icons/lucide/triangle-alert';
import Terminal from '~icons/lucide/terminal';
import CircleCheck from '~icons/lucide/circle-check';
import CircleX from '~icons/lucide/circle-x';
import Clock from '~icons/lucide/clock';
import FlaskConical from '~icons/lucide/flask-conical';
import Gauge from '~icons/lucide/gauge';
import ListChecks from '~icons/lucide/list-checks';
import LoaderCircle from '~icons/lucide/loader-circle';
import RefreshCw from '~icons/lucide/refresh-cw';
import ShieldCheck from '~icons/lucide/shield-check';
import type { ITableColumn } from '@free-code/plugins/vxe-grid';
import {
  getActiveCaseSetApi,
  getDriftLatestApi,
  getDriftStatusApi,
  getDriftTrendApi,
  getEvalAlertConfigApi,
  type AiEvalApi,
} from '@/api';
import { Button, Dialog, TabPanelPage, copyText } from '@free-code/ui';
import { ListTable, RowTitle, ListPanel, countChipClass } from '@/components/list';
import EmptyState from '@/components/EmptyState';
import { cn } from '@/utils/cn';
import { formatClockTime } from '@/utils/time';
import DriftTrendPanel from '../components/DriftTrendPanel';
import BaselinePanel from '../components/BaselinePanel';
import CaseDetailDialog from '../components/CaseDetailDialog';
import ConceptHint from '../components/ConceptHint';
import { CONCEPT_HELP } from '../concepts';
import { formatScore, toPercent } from '../utils';
import {
  caseTableWrapClass,
  contentClass,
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
const DRIFT_MISSING_NOTICE =
  '本次评测没有跑漂移（首次评测没有基线，或执行时用了 --drift=false），所以稳定用例、破坏性变更与平均漂移分没有意义，不代表「零变更」。';

// vxe 只认列上声明的 slots.default，字段名同名不会自动接管；漏写就退化成原始值
const caseColumns: ITableColumn[] = [
  { field: 'caseId', title: '用例', minWidth: 160, slots: { default: 'caseId' } },
  { field: 'driftScore', title: '漂移分', width: 110, align: 'right', slots: { default: 'driftScore' } },
  { field: 'stable', title: '稳定性', width: 100, slots: { default: 'stable' } },
  { field: 'breaking', title: '破坏性变更', width: 140, align: 'right', slots: { default: 'breaking' } },
  { field: 'warnings', title: '告警', width: 90, align: 'right', slots: { default: 'warnings' } },
  // 原来叫「结果」，与同行的「稳定性=漂移」看起来矛盾；这里指的是 Schema 结构校验
  { field: 'passed', title: '校验', width: 100, slots: { default: 'passed' } },
];

export default defineComponent({
  name: 'AiQualityDriftTab',
  props: {
    /** 父级传入的分段控件：放在标题位，避免标题与分段各占一行 */
    titleExtra: { type: Function as PropType<() => any>, default: undefined },
    /** 面板级操作条（跑评测）：渲染在标题下方、内容上方 */
    bannerExtra: { type: Function as PropType<() => any>, default: undefined },
  },
  setup(props) {
    const latest = ref<AiEvalApi.DriftRunLatest | null>(null);
    const trend = ref<AiEvalApi.DriftTrendPoint[]>([]);
    const status = ref<AiEvalApi.DriftStatus | null>(null);
    const alertConfig = ref<AiEvalApi.EvalAlertConfig | null>(null);
    /** 生效用例集条数：拿来判断「本次基线是不是只跑了一个子集」 */
    const activeCaseCount = ref(0);
    const helpVisible = ref(false);
    const loading = ref(true);
    /** 最近一次成功拉数的时间，页头显示「更新于 HH:mm」 */
    const updatedAt = ref<Date | null>(null);
    const detailVisible = ref(false);
    const selectedCase = ref<AiEvalApi.DriftCaseSummary | null>(null);

    const load = async () => {
      loading.value = true;
      try {
        // status 先决定「有没有产物目录」：没有目录时 latest 只会是 null，先拿到原因才能给出可执行空状态
        const [statusResult, alertResult, caseSetResult] = await Promise.allSettled([
          getDriftStatusApi(),
          getEvalAlertConfigApi(),
          getActiveCaseSetApi(),
        ]);
        activeCaseCount.value = caseSetResult.status === 'fulfilled' ? (caseSetResult.value?.sampleCount ?? 0) : 0;
        status.value = statusResult.status === 'fulfilled' ? statusResult.value : null;
        alertConfig.value = alertResult.status === 'fulfilled' ? alertResult.value : null;
        if (status.value?.hint) {
          latest.value = null;
          trend.value = [];
          updatedAt.value = new Date();
          return;
        }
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

    onMounted(load);

    const updatedLabel = computed(() => (updatedAt.value ? formatClockTime(updatedAt.value) : ''));

    const emptyReason = computed(() => {
      const current = status.value;
      if (!current) return '评测产物目录状态获取失败，无法判断是否还没跑评测';
      if (current.hint) return current.hint;
      if (current.runCount > 0) return `已有 ${current.runCount} 条 run，但取不到基线明细`;
      return '还没有任何评测 run';
    });

    /** 磁盘目录只在 source 含 files 时才是数据来源，落库后 exists=false 不影响显示 */
    const sourceLabel = computed(() => {
      const source = status.value?.source || 'none';
      if (source === 'mongo') return '已入库（不依赖磁盘）';
      if (source === 'files') return '读磁盘目录（历史保底）';
      if (source === 'mongo+files') return '库 + 磁盘产物';
      return '无数据来源';
    });

    /**
     * 评测执行命令：**只读后端 `status.runCommand`**。
     * 这条命令会让人直接复制去跑，硬编码的路径一旦被后端迁移就会引导人执行一条跑不通的命令。
     */
    const runCommand = computed(() => status.value?.runCommand?.trim() || '');

    const driftMissing = computed(() => latest.value?.driftMissing === true);

    /**
     * 本次基线只跑了用例集的子集。
     * 单条调试跑（--only=P2-G09）会产出 1 条基线；这时「稳定 N / 破坏性 M」只覆盖那一条，
     * 不提示会被读成整集结论。后端修合并逻辑后仍会出现（调试跑依然合法）。
     */
    const partialRun = computed(() => {
      const total = latest.value?.totalCases ?? 0;
      if (!total || !activeCaseCount.value) return false;
      return total < activeCaseCount.value;
    });

    const alertLabel = computed(() => {
      const config = alertConfig.value;
      if (!config || !config.enabled) return '未启用评测告警';
      return config.configured ? '评测告警已启用' : '评测告警已启用，但未配置通知通道';
    });

    const copyGateCommand = async () => {
      if (!runCommand.value) {
        ElMessage.warning('后端未下发评测命令，请查看「查看配置说明」里的信息');
        return;
      }
      const copied = await copyText(runCommand.value);
      if (copied) ElMessage.success('执行命令已复制');
      else ElMessage.warning('复制失败，请手动选择');
    };

    const statCards = computed(() => {
      const run = latest.value;
      if (!run) return [];
      const driftBase = run.driftCases ?? run.totalCases;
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
          // 0/0 是「没跑应用烟测」，不是「跑了全失败」——显示 0% 会被读成质量事故
          value: run.applyTotal > 0 ? `${toPercent(run.applyRate)}` : '—',
          unit: run.applyTotal > 0 ? '%' : '',
          hint:
            run.applyTotal > 0
              ? `${run.applyPassed} / ${run.applyTotal} 个用例可应用`
              : '应用烟测未运行（需本机编辑器 + Chrome）',
          help: CONCEPT_HELP.applyRate,
          icon: CircleCheck,
          tone: run.applyTotal > 0 ? 'success' : 'primary',
        },
        {
          key: 'stable',
          label: '未预期变更',
          value: driftMissing.value ? '—' : `${run.stable}`,
          // 分母是「参与漂移比较的用例数」：stable / breaking 只覆盖这些用例，
          // 用本次总用例数会把比例稀释成看起来很差。老库没 driftCases 才回退 totalCases。
          unit: driftMissing.value ? '' : `/ ${driftBase}`,
          hint: driftMissing.value
            ? '本次评测未跑漂移'
            : `破坏性 ${run.breaking} · 已知 ${run.knownBreaking}` +
              (driftBase < run.totalCases ? `（仅 ${driftBase} 条参与漂移比较）` : ''),
          help: CONCEPT_HELP.stableCases,
          icon: FlaskConical,
          tone: 'primary',
        },
      ];
    });

    /**
     * 诊断行：平均漂移分不进 KPI 条。
     * 它度量的是「一致性」而不是「质量」——模型换种写法但两个都对，漂移分照样高。
     */
    const driftDiagnostic = computed(() => {
      const run = latest.value;
      if (!run) return '';
      if (driftMissing.value) return '本次未跑漂移';
      return `平均漂移分 ${formatScore(run.avgDriftScore)} · 告警用例 ${run.warningCases}`;
    });

    const openDetail = (row: AiEvalApi.DriftCaseSummary) => {
      selectedCase.value = row;
      detailVisible.value = true;
    };

    return () => (
      <TabPanelPage>
        <ListPanel title="基线漂移" description="最近一次黄金集评测的 Schema / 应用通过率与漂移情况" icon={Activity}>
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
                <ElTag size="small" type="info">
                  {sourceLabel.value}
                </ElTag>
                <ElTag
                  size="small"
                  type={!alertConfig.value?.enabled ? 'info' : alertConfig.value.configured ? 'success' : 'warning'}
                >
                  {alertLabel.value}
                </ElTag>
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
                    数据来自手动 / 定时执行的黄金集评测
                    {runCommand.value ? `（${runCommand.value}）` : ''}，不是线上生成统计。
                    空数据通常代表「还没跑评测」，不代表服务异常。
                  </span>
                </div>

                {driftMissing.value ? (
                  <div class="flex shrink-0 items-start gap-1.5 border-b border-border-light px-5 py-2.5 text-[11.5px] leading-4.5 text-foreground-secondary">
                    <Info class="mt-0.5 size-3.5 shrink-0 text-primary" />
                    <span class="min-w-0 flex-1">{DRIFT_MISSING_NOTICE}</span>
                  </div>
                ) : null}

                {partialRun.value ? (
                  <div class="flex shrink-0 items-start gap-1.5 border-b border-border-light bg-warning/[0.06] px-5 py-2.5 text-[11.5px] leading-4.5 text-warning">
                    <TriangleAlert class="mt-0.5 size-3.5 shrink-0" />
                    <span class="min-w-0 flex-1">
                      本次只跑了 {latest.value?.totalCases ?? 0} / {activeCaseCount.value} 条用例， 漂移结论（稳定 /
                      破坏性）只覆盖这 {latest.value?.totalCases ?? 0} 条，不代表整集。
                    </span>
                  </div>
                ) : null}

                {status.value && status.value.ignoredCount > 0 ? (
                  <div class="flex shrink-0 items-start gap-1.5 border-b border-border-light px-5 py-2.5 text-[11.5px] leading-4.5 text-foreground-secondary">
                    <Info class="mt-0.5 size-3.5 shrink-0 text-primary" />
                    <span class="min-w-0 flex-1">
                      有 {status.value.ignoredCount} 个 run 缺 drift-summary.json，未参与统计。
                    </span>
                  </div>
                ) : null}

                {latest.value ? (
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
                              <span class={kpiStripValueClass}>{card.value}</span>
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
                                共 {latest.value.cases?.length ?? 0} 条参与漂移比较的用例
                                {latest.value.cases?.length !== latest.value.totalCases
                                  ? `（本次共跑 ${latest.value.totalCases} 条，其余未参与比较）`
                                  : ''}
                                ，点击行查看 breaking / warnings / info
                                {driftMissing.value ? '；本次未跑漂移，漂移分与破坏性变更均为 0' : ''}
                              </p>
                            </div>
                          </div>
                          <span class={heroMetaClass}>基线 {latest.value.runId}</span>
                        </header>
                        <div class={cn(panelBodyClass, 'min-h-0')}>
                          <div class={caseTableWrapClass}>
                            <ListTable
                              columns={caseColumns}
                              data={latest.value.cases ?? []}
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
                    </div>
                  </>
                ) : loading.value ? (
                  <div class="flex flex-1 items-center justify-center gap-2 py-16 text-[12px] text-foreground-secondary">
                    <LoaderCircle class="size-4 animate-spin" />
                    正在读取评测基线…
                  </div>
                ) : (
                  <section class={cn(panelCardClass, 'items-center justify-center py-16')}>
                    <EmptyState
                      description="还没有评测基线"
                      hint={`${emptyReason.value}。这是研发质量看板，不是业务数据。`}
                    >
                      {{
                        action: () => (
                          <div class="flex flex-wrap items-center justify-center gap-2">
                            <Button onClick={copyGateCommand}>
                              <Terminal />
                              复制执行命令
                            </Button>
                            <Button onClick={() => (helpVisible.value = true)}>查看配置说明</Button>
                          </div>
                        ),
                      }}
                    </EmptyState>
                  </section>
                )}
              </>
            ),
          }}
        </ListPanel>

        <CaseDetailDialog
          v-model={detailVisible.value}
          runId={latest.value?.runId ?? ''}
          caseId={selectedCase.value?.caseId ?? ''}
          summary={selectedCase.value}
        />

        <Dialog
          modelValue={helpVisible.value}
          title="评测产物配置"
          width="640px"
          appendToBody
          onUpdate:modelValue={(value: boolean) => (helpVisible.value = value)}
        >
          {{
            default: () => (
              <div class="flex flex-col gap-3 text-[12px] leading-5 text-foreground-secondary">
                <p class="m-0">
                  评测结果跑完会自动发布入库（Mongo <code>ai_eval_runs</code>，也可手工
                  <code>POST /api/ai/eval/drift/publish</code>），所以部署机不需要挂载 docs/eval/live； 没有入库的旧 run
                  仍会从磁盘目录读取。
                </p>
                <div>
                  <div class="mb-1 text-[13px] font-medium text-foreground-emphasis">执行一次评测</div>
                  {runCommand.value ? (
                    <pre class="m-0 overflow-auto rounded-base border border-border-light bg-background-subtle/40 p-3 font-mono text-[11px] leading-5 text-foreground">
                      {runCommand.value}
                    </pre>
                  ) : (
                    <span class="text-foreground-secondary">后端未下发评测命令（status.runCommand 为空）。</span>
                  )}
                </div>
                {status.value ? (
                  <div class="flex flex-col gap-1">
                    <div>
                      <span class="text-foreground-emphasis">数据来源：</span>
                      {sourceLabel.value}（库 {status.value.mongoRunCount} 条 / 磁盘 {status.value.diskRunCount} 条）
                    </div>
                    <div>
                      <span class="text-foreground-emphasis">run 总数：</span>
                      {status.value.runCount}
                    </div>
                    <div>
                      <span class="text-foreground-emphasis">磁盘目录：</span>
                      {status.value.root || '未配置'}（
                      {status.value.hint ||
                        (status.value.exists ? (status.value.readable ? '可读' : '不可读') : '不存在')}
                      ）
                    </div>
                  </div>
                ) : null}
              </div>
            ),
          }}
        </Dialog>
      </TabPanelPage>
    );
  },
});
