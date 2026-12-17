import { computed, defineComponent, onActivated, onDeactivated, onMounted, ref, watch, type PropType } from 'vue';
import { ElInput, ElMessage, ElMessageBox, ElOption, ElSelect, ElTag, ElTooltip } from 'element-plus';
import ClipboardList from '~icons/lucide/clipboard-list';
import HeartPulse from '~icons/lucide/heart-pulse';
import RefreshCw from '~icons/lucide/refresh-cw';
import ShieldCheck from '~icons/lucide/shield-check';
import TriangleAlert from '~icons/lucide/triangle-alert';
import type { ITableColumn } from '@free-code/plugins/vxe-grid';
import {
  activateCaseSetApi,
  createCaseSetApi,
  deleteCaseSetApi,
  getActiveCaseSetApi,
  getCaseHealthApi,
  getCaseKeysApi,
  listCandidatesApi,
  listCasesApi,
  listSamplesApi,
  listCaseSetsApi,
  setCaseStatusApi,
  type AiEvalApi,
  type GenSample,
} from '@/api';
import Lightbulb from '~icons/lucide/lightbulb';
import Trash2 from '~icons/lucide/trash-2';
import { Button, Dialog, TabPanelPage } from '@free-code/ui';
import EmptyState from '@/components/EmptyState';
import { ListPanel, ListTable, countChipClass, countChipValueClass } from '@/components/list';
import { hasAuth } from '@/router/utils/auth';
import { countAssertions, retiredKeysOf } from '../caseAssertions';
import CaseSetDetailDialog from '../components/CaseSetDetailDialog';
import CandidatesPanel from '../components/CandidatesPanel';
import {
  kpiStripCellClass,
  kpiStripClass4,
  kpiStripValueClass,
  panelFooterTipClass,
  panelSectionClass,
} from '../styles';
import { cn } from '@/utils/cn';

const EVAL_PERMISSION = 'ai:eval:manage';

const VERDICT_TAG: Record<AiEvalApi.CaseVerdict, { type: 'success' | 'warning' | 'danger' | 'info'; label: string }> = {
  healthy: { type: 'success', label: '健康' },
  too_easy: { type: 'warning', label: '永远通过' },
  too_hard: { type: 'danger', label: '永远不过' },
  stale: { type: 'info', label: '从未跑过' },
};

const VERDICT_HINT: Record<AiEvalApi.CaseVerdict, string> = {
  healthy: '',
  too_easy: '永远通过，没有区分度：加难度或禁用',
  too_hard: '永远不过：可能是题本身写错了',
  stale: '从未跑过',
};

const caseColumns: ITableColumn[] = [
  { field: 'id', title: '用例', width: 120, slots: { default: 'id' } },
  { field: 'name', title: '名称', minWidth: 120, slots: { default: 'name' } },
  { field: 'source', title: '来源', width: 96, slots: { default: 'source' } },
  { field: 'category', title: '分类', width: 100, slots: { default: 'category' } },
  { field: 'prompt', title: '需求原文', minWidth: 300, slots: { default: 'prompt' } },
  { field: 'assertions', title: '断言', width: 88, align: 'right', slots: { default: 'assertions' } },
  // 启停（状态）与判别力（健康度）是两件事，各占一列才不会看成同一维度
  { field: 'status', title: '状态', width: 100, slots: { default: 'status' } },
  { field: 'health', title: '健康度', width: 100, slots: { default: 'health' } },
  { field: 'action', title: '操作', width: 88, align: 'center', slots: { default: 'action' } },
];

/**
 * 评测用例（题库）：回归结论只有知道「拿哪些题测的」才有意义。
 *
 * 这一屏回答四件事：当前生效版本是什么、每题在测什么（断言 + 为什么）、
 * 哪些题已经失去区分度（健康度）、以及哪些断言键**已退役**（写了不检查）。
 */
export default defineComponent({
  name: 'AiQualityCaseSetTab',
  props: {
    /** 父级传入的分段控件：放在标题位，避免标题与分段各占一行 */
    titleExtra: { type: Function as PropType<() => any>, default: undefined },
    /** 面板级操作条（跑评测）：渲染在标题下方、内容上方 */
    bannerExtra: { type: Function as PropType<() => any>, default: undefined },
    /** 从评测页头「待审候选」点进来：信号递增即打开审核弹框 */
    openCandidatesSignal: { type: Number, default: 0 },
    /** 要定位的题（从页面列表「已是一道题 · 查看」进来）：命中就打开它的详情 */
    focusCaseId: { type: String, default: '' },
  },
  emits: ['candidatesChanged', 'candidatesOpened', 'caseFocused'],
  setup(props, { emit }) {
    const active = ref<AiEvalApi.EvalCaseSet | null>(null);
    const versions = ref<AiEvalApi.EvalCaseSetSummary[]>([]);
    const cases = ref<AiEvalApi.EvalCaseSample[]>([]);
    const health = ref<AiEvalApi.CaseHealth | null>(null);
    const keys = ref<AiEvalApi.CaseKeys | null>(null);
    const loading = ref(false);
    const casesLoading = ref(false);
    /** 题目列表加载完成的计数：用来判断「该找的都找过了」，空题库也能收尾 */
    const casesRevision = ref(0);
    const switching = ref('');
    const toggling = ref('');
    const selectedVersion = ref('');
    const statusFilter = ref<'' | 'active' | 'disabled'>('');
    const detailVisible = ref(false);
    const selectedSample = ref<AiEvalApi.EvalCaseSample | null>(null);
    /** 已知缺口有十几条，默认收起，否则把用例表挤成一行 */
    const gapsExpanded = ref(false);
    const healthExpanded = ref(false);

    /** 待审候选数：候选是待审队列（会清空），做成题库页顶部的一条入口而不是独立模块 */
    const pendingCandidates = ref(0);
    /** 已登记的考题来源（协作样本）：回答「样本池里有什么料」 */
    const samples = ref<GenSample[]>([]);
    const samplesExpanded = ref(false);
    const candidatesVisible = ref(false);
    const deleting = ref('');
    /** 版本列表全失败 = 后端不可用：不能显示成「没有生效版本」，那是另一种结论 */
    const loadFailed = ref(false);

    const createVisible = ref(false);
    const creating = ref(false);
    const createForm = ref({ version: '', purpose: '', activate: false });

    const canManage = computed(() => hasAuth(EVAL_PERMISSION));

    const loadCases = async (version: string) => {
      if (!version) {
        cases.value = [];
        return;
      }
      casesLoading.value = true;
      try {
        cases.value = await listCasesApi(version, statusFilter.value);
      } catch {
        cases.value = [];
      } finally {
        casesLoading.value = false;
        casesRevision.value += 1;
      }
    };

    const load = async () => {
      loading.value = true;
      try {
        // 互不阻塞：任一失败不该让整块空着
        const [activeResult, listResult, healthResult, keysResult] = await Promise.allSettled([
          getActiveCaseSetApi(),
          listCaseSetsApi(),
          getCaseHealthApi(30),
          getCaseKeysApi(),
        ]);
        active.value = activeResult.status === 'fulfilled' ? activeResult.value : null;
        versions.value = listResult.status === 'fulfilled' ? listResult.value : [];
        loadFailed.value = activeResult.status === 'rejected' && listResult.status === 'rejected';
        health.value = healthResult.status === 'fulfilled' ? healthResult.value : null;
        keys.value = keysResult.status === 'fulfilled' ? keysResult.value : null;
        selectedVersion.value = active.value?.version ?? versions.value[0]?.version ?? '';
        await loadCases(selectedVersion.value);
        // 候选数失败不影响题库展示
        const candidateResult = await listCandidatesApi('candidate').catch(() => null);
        pendingCandidates.value = candidateResult?.total ?? 0;
        const sampleResult = await listSamplesApi({ limit: 50 }).catch(() => null);
        samples.value = sampleResult?.list ?? [];
      } finally {
        loading.value = false;
      }
    };

    /**
     * 路由开了 keepAlive：切走再回来组件不会重建，`onMounted` 不重跑，
     * 于是「在页面管理登记了考题 → 回到这里」看到的还是旧待审数。
     * 只对「曾离开过」的激活重新加载，避免首次挂载跑两遍。
     */
    let leftOnce = false;
    onMounted(load);
    onDeactivated(() => (leftOnce = true));
    onActivated(() => {
      if (!leftOnce) return;
      leftOnce = false;
      void load();
    });

    const categories = computed(() => {
      const set = new Set(cases.value.map((sample) => sample.category).filter(Boolean));
      return set.size;
    });

    const sourceCount = computed(() => ({
      sample: cases.value.filter((item) => item.source === 'sample').length,
      manual: cases.value.filter((item) => item.source === 'manual').length,
    }));

    /** 有退役键的题：它们「看起来有断言、其实没测」，必须能一眼找出来 */
    const retiredCaseCount = computed(
      () =>
        cases.value.filter((item) => retiredKeysOf({ ...item.expect, ...item.unknownExpectKeys }).length > 0).length,
    );

    const healthById = computed(() => {
      const map = new Map<string, AiEvalApi.CaseHealthItem>();
      (health.value?.cases ?? []).forEach((item) => map.set(item.caseId, item));
      return map;
    });

    const openSample = (sample: AiEvalApi.EvalCaseSample) => {
      selectedSample.value = sample;
      detailVisible.value = true;
    };

    /** 切换生效版本会改变后续所有评测与生成注入的用例基线，必须二次确认 */
    const activate = async () => {
      const version = selectedVersion.value;
      if (!version || version === active.value?.version) {
        ElMessage.warning('请选择与当前生效版本不同的版本');
        return;
      }
      const target = versions.value.find((item) => item.version === version);
      try {
        await ElMessageBox.confirm(
          `切换后，后续评测与生成注入都会以「${version}」（${target?.caseCount ?? '?'} 条题）为基线。\n历史 run 不会删除，仍可在可用率回归里查看。`,
          '切换生效用例集',
          { type: 'warning', confirmButtonText: '确认切换', cancelButtonText: '取消' },
        );
      } catch {
        return;
      }
      switching.value = version;
      try {
        await activateCaseSetApi(version);
        ElMessage.success(`已切换到 ${version}`);
        await load();
      } finally {
        switching.value = '';
      }
    };

    const switchVersion = async (version: string) => {
      selectedVersion.value = version;
      await loadCases(version);
    };

    const toggleStatus = async (sample: AiEvalApi.EvalCaseSample) => {
      if (toggling.value) return;
      const next = sample.status === 'disabled' ? 'active' : 'disabled';
      try {
        await ElMessageBox.confirm(
          next === 'disabled'
            ? '禁用后这道题不再参与评测（历史 run 仍可比）。适合「永远通过、没有区分度」的题。'
            : '重新启用后，下一次评测会再次跑这道题。',
          next === 'disabled' ? '禁用这道题' : '启用这道题',
          { type: 'warning', confirmButtonText: next === 'disabled' ? '禁用' : '启用', cancelButtonText: '取消' },
        );
      } catch {
        return;
      }
      toggling.value = sample.id;
      try {
        await setCaseStatusApi(sample.id, next);
        ElMessage.success(next === 'disabled' ? '已禁用' : '已启用');
        await loadCases(selectedVersion.value);
      } finally {
        toggling.value = '';
      }
    };

    /**
     * 删版本：后端会拒绝两种（都是 `1200`）—— 正在生效、版本下还有题但没带 force。
     * 按 message 分流，不要笼统报「删除失败」。
     */
    const removeVersion = async () => {
      const version = selectedVersion.value;
      const target = versions.value.find((item) => item.version === version);
      if (!version || deleting.value) return;
      try {
        await ElMessageBox.confirm(
          `确定删除版本「${version}」吗？${target?.totalCases ? `该版本下有 ${target.totalCases} 道题，会一并删除。` : '该版本是空的。'}`,
          '删除题库版本',
          { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' },
        );
      } catch {
        return;
      }
      deleting.value = version;
      try {
        const result = await deleteCaseSetApi(version, false).catch((thrown: any) => {
          throw thrown;
        });
        void result;
      } catch (thrown: any) {
        const message = String(thrown?.message ?? '');
        if (thrown?.code !== 1200) {
          ElMessage.error(message || '删除失败');
          return;
        }
        if (message.includes('生效')) {
          ElMessage.warning('不能删正在生效的版本：先把别的版本设为生效');
          return;
        }
        // 还有题：二次确认后带 force 重删
        try {
          await ElMessageBox.confirm(`${message}。确认连题一起删？`, '该版本还有题', {
            type: 'warning',
            confirmButtonText: '连题一起删',
            cancelButtonText: '取消',
          });
        } catch {
          return;
        }
        try {
          const forced = await deleteCaseSetApi(version, true);
          if (forced) ElMessage.success(`已删除 ${forced.version}（连同 ${forced.deletedCases} 道题）`);
        } catch (again: any) {
          ElMessage.error(String(again?.message ?? '删除失败'));
          return;
        }
        await load();
        return;
      } finally {
        deleting.value = '';
      }
      ElMessage.success(`已删除 ${version}`);
      await load();
    };

    const openCreate = () => {
      const today = new Date();
      const stamp = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
      createForm.value = { version: `v-${stamp}`, purpose: '人选题库版本', activate: false };
      createVisible.value = true;
    };

    const submitCreate = async () => {
      const version = createForm.value.version.trim();
      if (!version) {
        ElMessage.warning('版本号不能为空');
        return;
      }
      if (createForm.value.activate) {
        try {
          await ElMessageBox.confirm(
            `「${version}」会立刻成为生效版本，后续所有评测与生成注入都以它为准。`,
            '建版本并设为生效',
            { type: 'warning', confirmButtonText: '建并生效', cancelButtonText: '取消' },
          );
        } catch {
          return;
        }
      }
      creating.value = true;
      try {
        await createCaseSetApi({
          version,
          purpose: createForm.value.purpose.trim() || '人选题库版本',
          activate: createForm.value.activate,
        });
        ElMessage.success(`已建版本 ${version}`);
        createVisible.value = false;
        await load();
      } finally {
        creating.value = false;
      }
    };

    /**
     * 定位某道题：题目列表加载完才找得到，所以 watch 的是「列表 + 目标」的组合。
     * 找不到（题已被删）也要把信号消费掉，否则每次进来都重试。
     */
    watch(
      () => [props.focusCaseId, casesRevision.value] as const,
      ([caseId, revision]) => {
        if (!caseId) return;
        const hit = cases.value.find((item) => item.id === caseId);
        if (!hit) {
          // 一次都没加载完就等下一次；加载过仍没有（题被删 / 空题库）也要消费掉信号
          if (revision > 0) emit('caseFocused');
          return;
        }
        openSample(hit);
        emit('caseFocused');
      },
    );

    watch(
      () => props.openCandidatesSignal,
      (value) => {
        if (value <= 0) return;
        candidatesVisible.value = true;
        // 消费掉信号：否则每次重新挂载都会弹一次
        emit('candidatesOpened');
      },
      // 首次挂载时信号已经有值（页头点进来的）也要打开
      { immediate: true },
    );

    /** 待审数变化要通知页头徽标（审核完立刻掉数字） */
    const notifyCandidates = () => {
      emit('candidatesChanged');
    };

    return () => (
      <TabPanelPage>
        <ListPanel
          title="评测用例"
          description="回归结论只有知道「拿哪些题测的」才有意义；这里能看到每题的完整断言与健康度"
          icon={ClipboardList}
        >
          {{
            titleExtra: () => props.titleExtra?.(),
            banner: () => (
              <>
                {pendingCandidates.value > 0 ? (
                  <div class="flex flex-wrap items-center gap-2 border-b border-border-light bg-warning/[0.06] px-5 py-2 text-[11.5px] leading-4.5 text-warning">
                    <TriangleAlert class="size-3.5 shrink-0" />
                    <span class="min-w-0 flex-1">
                      待审候选 {pendingCandidates.value} 条：从真实协作样本派生，确认后才会进题库
                    </span>
                    <Button class="h-7! px-2.5! text-[11.5px]!" onClick={() => (candidatesVisible.value = true)}>
                      <Lightbulb class="size-3" />
                      去审核
                    </Button>
                  </div>
                ) : null}
                {props.bannerExtra?.()}
              </>
            ),
            badge: () => (
              <span class={countChipClass}>
                {active.value?.version || '暂无生效版本'} ·{' '}
                <span class={countChipValueClass}>{active.value?.caseCount ?? 0}</span> 道题
                {active.value && active.value.totalCases > active.value.caseCount
                  ? `（共 ${active.value.totalCases}，含禁用）`
                  : ''}
              </span>
            ),
            actions: () => (
              <>
                <Button onClick={() => (candidatesVisible.value = true)}>
                  <Lightbulb class="size-3.5" />
                  候选{pendingCandidates.value ? ` ${pendingCandidates.value}` : ''}
                </Button>
                {canManage.value ? (
                  <Button onClick={openCreate}>
                    <ClipboardList class="size-3.5" />
                    建版本
                  </Button>
                ) : null}
                <Button disabled={loading.value} onClick={load}>
                  <RefreshCw class={cn('size-3.5', loading.value && 'animate-spin')} />
                  刷新
                </Button>
              </>
            ),
            toolbar: () => (
              <div class="flex flex-wrap items-center gap-2.5">
                <ElSelect v-model={selectedVersion.value} placeholder="选择版本" class="w-52!" onChange={switchVersion}>
                  {versions.value.map((item) => (
                    <ElOption key={item.version} label={`${item.version}（${item.caseCount} 条）`} value={item.version}>
                      <span class="flex items-center gap-2">
                        <span>{item.version}</span>
                        <span class="text-foreground-disabled">{item.caseCount} 条</span>
                        <ElTag size="small" type={item.active ? 'success' : 'info'}>
                          {item.active ? '生效中' : '未生效'}
                        </ElTag>
                      </span>
                    </ElOption>
                  ))}
                </ElSelect>
                <ElSelect
                  modelValue={statusFilter.value}
                  clearable
                  placeholder="全部状态"
                  class="w-30!"
                  onChange={(value: '' | 'active' | 'disabled') => {
                    statusFilter.value = value || '';
                    void loadCases(selectedVersion.value);
                  }}
                >
                  <ElOption label="参与评测" value="active" />
                  <ElOption label="已禁用" value="disabled" />
                </ElSelect>
                {canManage.value ? (
                  <Button
                    type="primary"
                    disabled={
                      loading.value || !selectedVersion.value || selectedVersion.value === active.value?.version
                    }
                    loading={switching.value !== ''}
                    onClick={activate}
                  >
                    切换生效
                  </Button>
                ) : null}
                {canManage.value ? (
                  <Button
                    disabled={loading.value || !selectedVersion.value}
                    loading={deleting.value !== ''}
                    onClick={() => void removeVersion()}
                  >
                    <Trash2 class="size-3.5" />
                    删除版本
                  </Button>
                ) : null}
                <span class="flex-1" />
                <span class="text-[10.5px] leading-4 text-foreground-disabled">
                  新题来自「评测 → 待审候选」的审核结果
                </span>
              </div>
            ),
            default: () => (
              <>
                {loadFailed.value ? (
                  <div class="flex shrink-0 flex-wrap items-center gap-2 border-b border-danger/30 bg-danger/[0.05] px-5 py-2 text-[11.5px] leading-4.5 text-danger">
                    <TriangleAlert class="size-3.5 shrink-0" />
                    <span class="min-w-0 flex-1">
                      题库加载失败（接口不可用或登录态过期）。下面的「暂无生效版本」「0 道题」不代表题库真的是空的。
                    </span>
                    <Button class="h-7! px-2.5! text-[11.5px]!" disabled={loading.value} onClick={load}>
                      重试
                    </Button>
                  </div>
                ) : null}

                <section class={kpiStripClass4}>
                  {[
                    {
                      key: 'version',
                      label: '生效版本',
                      value: active.value?.version || '—',
                      unit: '',
                      hint: active.value?.active ? '当前评测使用这一版' : '没有标记为生效的版本',
                    },
                    {
                      key: 'cases',
                      label: '题数',
                      value: String(active.value?.caseCount ?? 0),
                      unit: '道',
                      hint: `覆盖 ${categories.value} 个分类 · 样本派生 ${sourceCount.value.sample} / 手工 ${sourceCount.value.manual}`,
                    },
                    {
                      key: 'health',
                      label: '健康度',
                      value: health.value ? `${health.value.summary.healthy}/${health.value.summary.total}` : '—',
                      unit: health.value ? '道' : '',
                      hint: health.value
                        ? `永远通过 ${health.value.summary.tooEasy} · 永远不过 ${health.value.summary.tooHard} · 没跑过 ${health.value.summary.stale}`
                        : '按近 30 天 run 判',
                    },
                    {
                      key: 'retired',
                      label: '假断言',
                      value: String(retiredCaseCount.value),
                      unit: '道',
                      hint: '含已退役键的题：写了不报错，但不产生检查项',
                      tone: retiredCaseCount.value > 0 ? ('warn' as const) : undefined,
                    },
                  ].map((item) => (
                    <div key={item.key} class={kpiStripCellClass}>
                      <span class="min-w-0 truncate text-[11.5px] leading-4 text-foreground-secondary">
                        {item.label}
                      </span>
                      <div class="flex items-baseline gap-1">
                        <span
                          class={cn(
                            kpiStripValueClass,
                            item.key === 'version' ? 'text-[16px]' : '',
                            item.tone === 'warn' ? 'text-warning' : '',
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

                {samples.value.length ? (
                  <div class="shrink-0 border-b border-border-light bg-background-subtle/30 px-5 py-2">
                    <button
                      type="button"
                      class="flex w-full cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 font-[inherit] text-[11.5px] font-medium text-foreground-secondary"
                      onClick={() => (samplesExpanded.value = !samplesExpanded.value)}
                    >
                      <ClipboardList class="size-3.5 shrink-0" />
                      已登记的考题来源 {samples.value.length} 条
                      <span class="text-foreground-disabled">
                        （成对样本 {samples.value.filter((item) => item.hasAiDraft).length} 条可派生完整断言）
                      </span>
                      <span class="ml-auto shrink-0 text-foreground-disabled">
                        {samplesExpanded.value ? '收起' : '展开'}
                      </span>
                    </button>
                    {samplesExpanded.value ? (
                      <div class="mt-1.5 flex max-h-[180px] flex-col gap-1 overflow-y-auto editor-thin-scroll">
                        {samples.value.map((sample) => (
                          <div
                            key={sample.id}
                            class="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] leading-4"
                          >
                            <span class="min-w-0 flex-1 truncate text-foreground" title={sample.prompt}>
                              {sample.prompt || '（没有需求原文，无法成为考题）'}
                            </span>
                            <span class="shrink-0 rounded bg-background-active px-1.5 text-[10px] text-foreground-secondary">
                              {sample.source === 'manual' ? '手工登记' : sample.source}
                            </span>
                            <span
                              class={cn(
                                'shrink-0 rounded px-1.5 text-[10px]',
                                sample.hasAiDraft
                                  ? 'bg-success/10 text-success'
                                  : 'bg-background-active text-foreground-disabled',
                              )}
                              title={
                                sample.hasAiDraft
                                  ? '有 AI 初稿：可派生 forbiddenTypes（不要什么）'
                                  : '没有 AI 初稿：只能派生正向断言（要有什么）'
                              }
                            >
                              {sample.hasAiDraft ? '有初稿' : '无初稿'}
                            </span>
                            <span class="shrink-0 text-[10px] text-foreground-disabled">
                              {sample.candidateId ? '已派生候选' : '未派生'}
                            </span>
                            <span class="shrink-0 tabular-nums text-[10px] text-foreground-disabled">
                              {sample.createdAt || '—'}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {health.value && health.value.summary.hints.length ? (
                  <div class="shrink-0 border-b border-border-light bg-warning/[0.04] px-5 py-2">
                    <button
                      type="button"
                      class="flex w-full cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 font-[inherit] text-[11.5px] font-medium text-warning"
                      onClick={() => (healthExpanded.value = !healthExpanded.value)}
                    >
                      <HeartPulse class="size-3.5 shrink-0" />
                      题库健康提示 {health.value.summary.hints.length} 条
                      <span class="ml-auto shrink-0 text-foreground-disabled">
                        {healthExpanded.value ? '收起' : '展开'}
                      </span>
                    </button>
                    {healthExpanded.value ? (
                      <ul class="m-0 mt-1 flex list-none flex-col gap-0.5 p-0">
                        {health.value.summary.hints.map((hint, index) => (
                          <li key={index} class="text-[11px] leading-4 text-foreground-secondary">
                            · {hint}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                ) : null}

                <ListTable
                  columns={caseColumns}
                  data={cases.value}
                  loading={loading.value || casesLoading.value}
                  onRowClick={openSample}
                  cellSlots={{
                    id: ({ row }: { row: AiEvalApi.EvalCaseSample }) => (
                      <span class="font-mono text-[12px] font-medium text-foreground-emphasis">{row.id}</span>
                    ),
                    name: ({ row }: { row: AiEvalApi.EvalCaseSample }) => (
                      <span class="text-[13px] text-foreground">{row.name || '—'}</span>
                    ),
                    source: ({ row }: { row: AiEvalApi.EvalCaseSample }) => (
                      <ElTooltip
                        content={
                          row.source === 'sample'
                            ? `从真实协作样本派生${row.provenance.sampleId ? `（样本 ${row.provenance.sampleId}）` : ''}`
                            : '人手登记：没有 AI 初稿，只有正向断言'
                        }
                        placement="top"
                      >
                        <span
                          class={cn(
                            'rounded px-1.5 py-px text-[10.5px] leading-4',
                            row.source === 'sample'
                              ? 'bg-primary/10 text-primary'
                              : 'bg-background-active text-foreground-secondary',
                          )}
                        >
                          {row.source === 'sample' ? '样本派生' : '手工'}
                        </span>
                      </ElTooltip>
                    ),
                    category: ({ row }: { row: AiEvalApi.EvalCaseSample }) => (
                      <span class="rounded bg-background-subtle px-1.5 py-px font-mono text-[10.5px] text-foreground-secondary">
                        {row.category || '—'}
                      </span>
                    ),
                    prompt: ({ row }: { row: AiEvalApi.EvalCaseSample }) => (
                      <ElTooltip content={row.prompt} placement="top" showAfter={600}>
                        <span class="line-clamp-2 text-[12px] leading-4.5 text-foreground-secondary">{row.prompt}</span>
                      </ElTooltip>
                    ),
                    assertions: ({ row }: { row: AiEvalApi.EvalCaseSample }) => {
                      const fake = retiredKeysOf({ ...row.expect, ...row.unknownExpectKeys }).length;
                      return (
                        <span class="inline-flex items-center gap-1 tabular-nums">
                          <span class="text-foreground">{countAssertions(row.expect)}</span>
                          {fake ? (
                            <ElTooltip content={`含 ${fake} 个已退役键，不产生检查项`} placement="top">
                              <TriangleAlert class="size-3 text-warning" />
                            </ElTooltip>
                          ) : null}
                        </span>
                      );
                    },
                    status: ({ row }: { row: AiEvalApi.EvalCaseSample }) => (
                      <ElTag size="small" type={row.status === 'disabled' ? 'info' : 'success'} effect="plain">
                        {row.status === 'disabled' ? '已禁用' : '参与评测'}
                      </ElTag>
                    ),
                    health: ({ row }: { row: AiEvalApi.EvalCaseSample }) => {
                      const item = healthById.value.get(row.id);
                      // 禁用的题不跑，健康度无意义：留「—」而不是显示旧结论
                      if (!item || row.status === 'disabled') {
                        return <span class="text-[11px] text-foreground-disabled">—</span>;
                      }
                      const verdict = VERDICT_TAG[item.verdict];
                      return (
                        <ElTooltip content={VERDICT_HINT[item.verdict] || '近 30 天表现正常'} placement="top">
                          <span class="inline-flex items-center gap-1">
                            <ElTag size="small" type={verdict.type}>
                              {verdict.label}
                            </ElTag>
                            {item.runs ? (
                              <span class="text-[10.5px] tabular-nums text-foreground-disabled">
                                {item.passed}/{item.runs}
                              </span>
                            ) : null}
                          </span>
                        </ElTooltip>
                      );
                    },
                    action: ({ row }: { row: AiEvalApi.EvalCaseSample }) => (
                      <span class="inline-flex items-center justify-center whitespace-nowrap">
                        {canManage.value ? (
                          <button
                            type="button"
                            class="cursor-pointer border-0 bg-transparent p-0 text-[11.5px] text-primary"
                            disabled={toggling.value === row.id}
                            onClick={(event: MouseEvent) => {
                              event.stopPropagation();
                              void toggleStatus(row);
                            }}
                          >
                            {row.status === 'disabled' ? '启用' : '禁用'}
                          </button>
                        ) : (
                          <span class="text-[11px] text-foreground-disabled">—</span>
                        )}
                      </span>
                    ),
                    empty: () => (
                      <EmptyState
                        description="这一版还没有题"
                        hint="点右上「候选」审核真实协作样本（或页面管理里「登记为考题」），收进题库后这里就有了。"
                      />
                    ),
                  }}
                />

                {active.value?.knownGaps.length ? (
                  <div class={cn(panelFooterTipClass, 'block max-h-[40vh] overflow-y-auto editor-thin-scroll')}>
                    <button
                      type="button"
                      class="mb-1 flex w-full cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 font-[inherit] text-[11.5px] font-medium text-warning"
                      onClick={() => (gapsExpanded.value = !gapsExpanded.value)}
                    >
                      <TriangleAlert class="size-3.5 shrink-0" />
                      已知缺口 {active.value.knownGaps.length} 项（这些失败不计为 bug）
                      <span class="ml-auto shrink-0 text-foreground-disabled">
                        {gapsExpanded.value ? '收起' : '展开'}
                      </span>
                    </button>
                    {gapsExpanded.value ? (
                      <ul class="m-0 flex list-none flex-col gap-1 p-0">
                        {active.value.knownGaps.map((gap, index) => (
                          <li key={index} class="flex gap-1.5 text-[11.5px] leading-4.5 text-foreground-secondary">
                            <span class="shrink-0 tabular-nums text-foreground-disabled">{index + 1}.</span>
                            <span class="min-w-0 flex-1">{gap}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p class="m-0 line-clamp-2 text-[11px] leading-4 text-foreground-disabled">
                        {active.value.knownGaps[0]}
                      </p>
                    )}
                  </div>
                ) : (
                  <div class={panelFooterTipClass}>
                    <span class="inline-flex items-center gap-1">
                      <ShieldCheck class="size-3.5" />
                      点任意一行查看完整断言与每条 why
                    </span>
                    {keys.value ? <span>断言键 {Object.keys(keys.value.keys).length} 个有效</span> : null}
                  </div>
                )}
              </>
            ),
          }}
        </ListPanel>

        <CaseSetDetailDialog v-model={detailVisible.value} sample={selectedSample.value} />

        <Dialog
          modelValue={candidatesVisible.value}
          title="待审候选（来自真实协作样本）"
          width="1000px"
          contentHeight="76vh"
          appendToBody
          onUpdate:modelValue={(value: boolean) => (candidatesVisible.value = value)}
        >
          {{
            default: () => (
              <CandidatesPanel
                embedded
                onDecided={() => {
                  // 审核完既刷新题库，也让页头徽标掉数字
                  void load();
                  notifyCandidates();
                }}
                versions={versions.value.map((item) => ({
                  version: item.version,
                  active: item.active,
                  caseCount: item.caseCount,
                }))}
                activeVersion={active.value?.version ?? ''}
              />
            ),
          }}
        </Dialog>

        <Dialog
          modelValue={createVisible.value}
          title="新建题库版本"
          width="520px"
          autoHeight
          appendToBody
          onUpdate:modelValue={(value: boolean) => (createVisible.value = value)}
        >
          {{
            default: () => (
              <div class="flex flex-col gap-3">
                <div class="flex flex-col gap-1">
                  <span class="text-[11px] leading-4 text-foreground-secondary">版本号</span>
                  <ElInput
                    modelValue={createForm.value.version}
                    placeholder="如 v3-2026-12-02"
                    onUpdate:modelValue={(value: string) => (createForm.value.version = value)}
                  />
                </div>
                <div class="flex flex-col gap-1">
                  <span class="text-[11px] leading-4 text-foreground-secondary">用途说明</span>
                  <ElInput
                    modelValue={createForm.value.purpose}
                    placeholder="这批题是干什么的"
                    onUpdate:modelValue={(value: string) => (createForm.value.purpose = value)}
                  />
                </div>
                <span class="text-[11px] leading-4 text-foreground-disabled">
                  建完是空题库；题从「评测 → 待审候选」审核后收进来。设为生效会立刻改变后续所有评测的基线。
                </span>
              </div>
            ),
            footer: () => (
              <div class="flex items-center justify-end gap-2">
                <Button disabled={creating.value} onClick={() => (createVisible.value = false)}>
                  取消
                </Button>
                <Button type="primary" loading={creating.value} onClick={() => void submitCreate()}>
                  创建
                </Button>
              </div>
            ),
          }}
        </Dialog>
      </TabPanelPage>
    );
  },
});
