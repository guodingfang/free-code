import { computed, defineComponent, h, onMounted, PropType, ref } from 'vue';
import { ElCheckbox, ElMessage, ElMessageBox, ElOption, ElSelect } from 'element-plus';
import Activity from '~icons/lucide/activity';
import Bot from '~icons/lucide/bot';
import Eye from '~icons/lucide/eye';
import History from '~icons/lucide/history';
import Pencil from '~icons/lucide/pencil';
import Plus from '~icons/lucide/plus';
import RefreshCw from '~icons/lucide/refresh-cw';
import TrendingDown from '~icons/lucide/trending-down';
import TrendingUp from '~icons/lucide/trending-up';
import TriangleAlert from '~icons/lucide/triangle-alert';
import { Button, TabPanelPage } from '@free-code/ui';
import {
  applyItemEffectsApi,
  createItemApi,
  decideItemApi,
  decideItemsBatchApi,
  getItemStatsApi,
  listItemsApi,
  refreshItemsApi,
  updateItemApi,
  type Item,
  type ItemDecideAction,
  type ItemLayer,
  type ItemSource,
  type ItemStats,
  type ItemStatus,
} from '@/api';
import EmptyState from '@/components/EmptyState';
import { ListPanel } from '@/components/list';
import { hasAuth } from '@/router/utils/auth';
import { cn } from '@/utils/cn';
import {
  ITEM_LAYER_HINT,
  ITEM_LAYER_LABEL,
  ITEM_SOURCE_HINT,
  ITEM_SOURCE_LABEL,
  ITEM_STATUS_DESC,
  ITEM_STATUS_LABEL,
  ITEM_TEXT_LIMIT,
  INTENT_FILTER_OPTIONS,
  ITEM_VERDICT_CLASS,
  isItemEditable,
  isItemTextMissing,
  itemEvidenceText,
  itemInjectionState,
  itemIntentGroup,
  itemIntentLabel,
  itemInjectionText,
  itemRetiredText,
  itemVerdictDetail,
  itemVerdictText,
  type ItemFormPayload,
} from '../items';
import { panelFooterTipClass } from '../styles';
import ItemFormDialog from './ItemFormDialog';
import ItemsFunnel from './ItemsFunnel';
import ItemsPreviewDialog from './ItemsPreviewDialog';
import MemoryUsagesPanel from './MemoryUsagesPanel';

const MANAGE_PERMISSION = 'ai:eval:manage';

const SOURCE_OPTIONS: ItemSource[] = ['auto-metric', 'auto-eval', 'auto-sample', 'auto-suggestion', 'manual'];

const sourceBadgeClass: Record<ItemSource, string> = {
  'auto-metric': 'bg-success/10 text-success',
  'auto-eval': 'bg-warning/10 text-warning',
  'auto-sample': 'bg-primary/10 text-primary',
  'auto-suggestion': 'bg-primary/10 text-primary',
  manual: 'bg-background-active text-foreground-secondary',
};

const sourceBarClass: Record<ItemSource, string> = {
  'auto-metric': 'bg-success',
  'auto-eval': 'bg-warning',
  'auto-sample': 'bg-primary',
  'auto-suggestion': 'bg-primary',
  manual: 'bg-foreground-disabled',
};

/** 状态色轨：扫读时先于文字被看到 */
const statusRailClass: Record<ItemStatus, string> = {
  pending: 'bg-warning',
  active: 'bg-success',
  retired: 'bg-border-strong',
};

const actionLabel: Record<ItemDecideAction, string> = {
  activate: '启用',
  retire: '停用',
  ignore: '忽略',
};

const smallButtonClass = 'h-6.5! px-2.5! text-[11.5px]!';

/** 生命周期事件：后端 `history[].event` 的四个取值 */
const HISTORY_EVENT_LABEL: Record<string, string> = {
  activated: '启用',
  retired: '停用',
  revived: '恢复',
  ignored: '忽略',
};

const HISTORY_EVENT_CLASS: Record<string, string> = {
  activated: 'bg-success/10 text-success',
  retired: 'bg-background-active text-foreground-secondary',
  revived: 'bg-primary/10 text-primary',
  ignored: 'bg-background-active text-foreground-disabled',
};

/**
 * 记忆台账（items）：**所有能改生成行为的东西只有这一个来源**。
 *
 * 布局是「左观测、右处理」：左侧常驻漏斗与来源分布（回答「有多少落到了生效」），
 * 右侧三段式清单（待处理 / 生效中 / 已停用）按状态分组、同组内用分隔线而不是一张张卡片 ——
 * 三张独立卡片会让页面看着像三份表格堆在一起。
 *
 * `retired` 可以恢复（唯一例外是 graduated：已固化进 system.md，恢复会重复注入）。
 * 用后端给的 `canActivate` / `cannotActivateReason` 决定按钮，不要自己拼状态规则。
 */
export default defineComponent({
  name: 'AiQualityItemsPanel',
  props: {
    /** 父级传入的分段控件：放在标题位，避免标题与分段各占一行 */
    titleExtra: { type: Function as PropType<() => any>, default: undefined },
  },
  setup(props) {
    const pending = ref<Item[]>([]);
    const active = ref<Item[]>([]);
    const retired = ref<Item[]>([]);
    const stats = ref<ItemStats | null>(null);
    const loading = ref(false);
    /** 三个列表全失败 = 后端不可用：此时不能显示「没有条目」，那会被读成数据真的空了 */
    const loadFailed = ref(false);
    const deciding = ref('');
    const refreshing = ref(false);
    const applying = ref(false);
    const batchBusy = ref(false);
    /** 台账刷新时让「最近命中」一起重拉（记忆删除/恢复后列表里的标题与状态会变） */
    const usagesRevision = ref(0);
    let itemsLoadedOnce = false;

    /** 语义筛选在本地做：类型档是内部概念，筛它没意义（接口只按 kind 分组，不改接口） */
    const intentFilter = ref<'' | 'defect' | 'requirement'>('');
    const sourceFilter = ref<ItemSource | ''>('');
    /**
     * 注入情况筛选：漏斗里的「已注入」是**生效项的子集**，不在这里给出入口的话，
     * 页面上没有任何地方能回答「哪几条真的被生成读过」。
     */
    const injectionFilter = ref<'all' | 'injected' | 'none'>('all');
    const retiredOpen = ref(false);

    const pendingSelected = ref<Set<string>>(new Set());
    const activeSelected = ref<Set<string>>(new Set());
    const expandedEvidence = ref<Set<string>>(new Set());
    /** 生命周期记录：与证据分开记，展开一条不影响另一条 */
    const expandedHistory = ref<Set<string>>(new Set());

    const previewVisible = ref(false);
    const previewLayer = ref<ItemLayer>('act');
    /** 行内「预览」带上这一条：弹框只回答「它这次进不进得去」 */
    const previewFocus = ref<Item | null>(null);
    const formVisible = ref(false);
    const formItem = ref<Item | null>(null);
    const saving = ref(false);

    const canManage = computed(() => hasAuth(MANAGE_PERMISSION));
    const injectionOff = computed(() => stats.value != null && !stats.value.enabled);
    const filtered = computed(
      () => Boolean(intentFilter.value || sourceFilter.value) || injectionFilter.value !== 'all',
    );

    const byIntent = (items: Item[]) =>
      intentFilter.value ? items.filter((item) => itemIntentGroup(item.kind) === intentFilter.value) : items;

    const byInjection = (items: Item[]) => {
      if (injectionFilter.value === 'injected') return items.filter((item) => item.injectionCount > 0);
      if (injectionFilter.value === 'none') return items.filter((item) => item.injectionCount === 0);
      return items;
    };

    const pendingShown = computed(() => byIntent(byInjection(pending.value)));
    const activeShown = computed(() => byIntent(byInjection(active.value)));
    const retiredShown = computed(() => byIntent(byInjection(retired.value)));

    const load = async () => {
      loading.value = true;
      try {
        const query = { source: sourceFilter.value };
        const [pendingResult, activeResult, retiredResult, statsResult] = await Promise.allSettled([
          listItemsApi({ status: 'pending', ...query }),
          listItemsApi({ status: 'active', ...query }),
          listItemsApi({ status: 'retired', ...query }),
          getItemStatsApi(),
        ]);
        pending.value = pendingResult.status === 'fulfilled' ? pendingResult.value.list : [];
        active.value = activeResult.status === 'fulfilled' ? activeResult.value.list : [];
        retired.value = retiredResult.status === 'fulfilled' ? retiredResult.value.list : [];
        stats.value = statsResult.status === 'fulfilled' ? statsResult.value : null;
        loadFailed.value = [pendingResult, activeResult, retiredResult].every((result) => result.status === 'rejected');
        pendingSelected.value = new Set();
        activeSelected.value = new Set();
      } finally {
        loading.value = false;
        if (itemsLoadedOnce) usagesRevision.value += 1;
        itemsLoadedOnce = true;
      }
    };

    onMounted(load);

    /** 来源分布：只统计生效项（它回答「现在生效的都从哪来」），条长按最大值归一 */
    const sourceRows = computed(() => {
      const counts = stats.value?.activeBySource;
      if (!counts) return [];
      const max = Math.max(1, ...SOURCE_OPTIONS.map((source) => counts[source] ?? 0));
      return SOURCE_OPTIONS.map((source) => ({
        source,
        label: ITEM_SOURCE_LABEL[source],
        count: counts[source] ?? 0,
        width: `${Math.max(((counts[source] ?? 0) / max) * 100, counts[source] ? 6 : 0)}%`,
      }));
    });

    const toggleEvidence = (id: string) => {
      const next = new Set(expandedEvidence.value);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      expandedEvidence.value = next;
    };

    const toggleHistory = (id: string) => {
      const next = new Set(expandedHistory.value);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      expandedHistory.value = next;
    };

    const toggleSelect = (status: 'pending' | 'active', id: string, checked: boolean) => {
      const setRef = status === 'pending' ? pendingSelected : activeSelected;
      const next = new Set(setRef.value);
      if (checked) next.add(id);
      else next.delete(id);
      setRef.value = next;
    };

    const toggleSelectAll = (status: 'pending' | 'active', items: Item[], checked: boolean) => {
      const setRef = status === 'pending' ? pendingSelected : activeSelected;
      setRef.value = checked ? new Set(items.map((item) => item.id)) : new Set();
    };

    /** 批量裁决不整体回滚：必须逐条展示结果，而不是甩一句「操作失败」 */
    const runBatch = async (status: 'pending' | 'active', action: ItemDecideAction) => {
      const ids = [...(status === 'pending' ? pendingSelected : activeSelected).value];
      if (!ids.length || batchBusy.value) return;
      if (action !== 'activate') {
        try {
          await ElMessageBox.confirm(
            `将${actionLabel[action]}选中的 ${ids.length} 条。${action === 'ignore' ? '忽略等同丢弃，' : ''}已停用的项不能复活。`,
            `批量${actionLabel[action]}`,
            { type: 'warning', confirmButtonText: actionLabel[action], cancelButtonText: '取消' },
          );
        } catch {
          return;
        }
      }
      batchBusy.value = true;
      try {
        const result = await decideItemsBatchApi({ ids, action });
        ElMessage.success(
          `已${actionLabel[action]} ${result.succeeded} 条${result.failed ? `，${result.failed} 条失败` : ''}`,
        );
        const failures = result.results.filter((item) => !item.ok);
        if (failures.length) {
          await ElMessageBox.alert(
            h(
              'div',
              { class: 'whitespace-pre-line text-[12px] leading-5' },
              failures.map((item) => `${item.id.slice(0, 8)}：${item.message || '失败'}`).join('\n'),
            ),
            '部分条目未处理',
          ).catch(() => undefined);
        }
        await load();
      } finally {
        batchBusy.value = false;
      }
    };

    const openPreview = (item?: Item) => {
      previewFocus.value = item ?? null;
      previewLayer.value = (item?.layers[0] as ItemLayer | undefined) ?? 'act';
      previewVisible.value = true;
    };

    const openCreate = () => {
      formItem.value = null;
      formVisible.value = true;
    };

    const openEdit = (item: Item) => {
      formItem.value = item;
      formVisible.value = true;
    };

    const submitForm = async (payload: ItemFormPayload) => {
      if (saving.value) return;
      saving.value = true;
      try {
        if (formItem.value) {
          await updateItemApi(formItem.value.id, payload);
          ElMessage.success('已保存，version +1');
        } else {
          await createItemApi(payload);
          ElMessage.success('已新增并生效，后续生成会带上它');
        }
        formVisible.value = false;
        await load();
      } finally {
        saving.value = false;
      }
    };

    /** 空正文的 pending 项必须先补一句才能启用，否则后端只会回 1001 */
    const promptTextAndActivate = async (item: Item) => {
      try {
        const { value } = await ElMessageBox.prompt(
          '这条还没有正文。启用前补一句可执行的约束（会同时写回正文）。',
          '补一句并启用',
          {
            type: 'warning',
            confirmButtonText: '保存并启用',
            cancelButtonText: '取消',
            inputType: 'textarea',
            inputPlaceholder: '- 图表组件必须绑定数据来源',
            inputValidator: (input: string) => {
              const text = input?.trim() ?? '';
              if (!text) return '正文不能为空';
              const limit = ITEM_TEXT_LIMIT[item.type];
              if (text.length > limit) return `上限 ${limit} 字，当前 ${text.length} 字`;
              return true;
            },
          },
        );
        return value.trim();
      } catch {
        return null;
      }
    };

    const decide = async (item: Item, action: ItemDecideAction) => {
      if (deciding.value) return;
      let extraText = '';
      if (action === 'activate' && isItemTextMissing(item)) {
        const text = await promptTextAndActivate(item);
        if (!text) return;
        extraText = text;
      }
      if (action === 'retire' || action === 'ignore') {
        const detail =
          action === 'retire'
            ? '停用后不再注入；之后可以在「已停用」里恢复（恢复会重置观测窗口）。'
            : '忽略等同丢弃（retiredReason=ignored），之后不会再出现在待处理里。';
        try {
          await ElMessageBox.confirm(`确定要${actionLabel[action]}吗？\n\n${detail}`, actionLabel[action], {
            type: 'warning',
            confirmButtonText: actionLabel[action],
            cancelButtonText: '取消',
          });
        } catch {
          return;
        }
      }
      deciding.value = item.id;
      try {
        await decideItemApi({ id: item.id, action, ...(extraText ? { text: extraText } : {}) });
        ElMessage.success(`已${actionLabel[action]}`);
        await load();
      } catch {
        // 1001 / 1200 由请求层提示；重新拉一次让界面回到真实状态
        await load();
      } finally {
        deciding.value = '';
      }
    };

    const refreshNow = async () => {
      if (refreshing.value) return;
      refreshing.value = true;
      try {
        const result = await refreshItemsApi(7);
        if (result) {
          // 三个数各说一件事：created 是新规则项，refreshed 是既有项归正，pendingAfter 才是待处理
          const head = `近 ${result.windowDays} 天：${result.created > 0 ? `新增 ${result.created} 条待处理规则` : `没有新的失败证据（归正 ${result.refreshed} 条已有规则）`}`;
          const tail = result.pendingAfter == null ? '' : `；待处理规则项 ${result.pendingAfter} 条`;
          ElMessage.success(`${head}${tail}。`);
        }
        await load();
      } finally {
        refreshing.value = false;
      }
    };

    const applyEffects = async () => {
      if (applying.value) return;
      applying.value = true;
      try {
        const result = await applyItemEffectsApi();
        if (result) {
          ElMessage.success(
            `回写 ${result.checked} 条：有效 ${result.effective} · 无差异 ${result.noEffect} · 更差 ${result.worse} · 观察中 ${result.pending} · 停用 ${result.retired}`,
          );
        }
        await load();
      } finally {
        applying.value = false;
      }
    };

    /** 元信息压成一条可扫读的行：证据 / 注入 / 上次注入 / 关键词 */
    const metaText = (item: Item) => {
      const parts: string[] = [];
      const evidence = itemEvidenceText(item);
      if (evidence) parts.push(evidence);
      if (item.lastInjectedAt) parts.push(`上次注入 ${item.lastInjectedAt}`);
      if (item.effectSamples > 0) parts.push(`窗口样本 ${item.effectSamples}`);
      if (item.whenKeywords.length) parts.push(`命中 ${item.whenKeywords.join(' / ')}`);
      return parts.join(' · ');
    };

    const renderRow = (item: Item) => {
      const textMissing = isItemTextMissing(item);
      const evidenceOpen = expandedEvidence.value.has(item.id);
      const historyOpen = expandedHistory.value.has(item.id);
      const isRetired = item.status === 'retired';
      const editable = isItemEditable(item);
      const selectedSet = item.status === 'active' ? activeSelected : pendingSelected;
      return (
        <div
          key={item.id}
          class={cn(
            'relative flex gap-2.5 py-2.5 pr-3.5 pl-4 transition-colors',
            textMissing ? 'bg-warning/[0.04]' : 'hover:bg-background-subtle/50',
            isRetired && 'opacity-90',
          )}
        >
          <span class={cn('absolute inset-y-2.5 left-0 w-[3px] rounded-r-full', statusRailClass[item.status])} />

          {isRetired ? (
            <span class="w-3.5 shrink-0" />
          ) : (
            <ElCheckbox
              class="mt-0.5 shrink-0"
              modelValue={selectedSet.value.has(item.id)}
              onChange={(value: string | number | boolean) =>
                toggleSelect(item.status as 'pending' | 'active', item.id, Boolean(value))
              }
            />
          )}

          <div class="flex min-w-0 flex-1 flex-col gap-1">
            <div class="flex flex-wrap items-center gap-1.5">
              {item.source ? (
                <span
                  class={cn(
                    'inline-flex shrink-0 rounded px-1.5 py-px text-[10.5px] font-medium leading-4',
                    sourceBadgeClass[item.source],
                  )}
                  title={ITEM_SOURCE_HINT[item.source]}
                >
                  {ITEM_SOURCE_LABEL[item.source]}
                </span>
              ) : (
                <span
                  class="inline-flex shrink-0 rounded bg-background-active px-1.5 py-px text-[10.5px] leading-4 text-foreground-disabled"
                  title="后端返回了前端不认识的来源：按只读处理"
                >
                  来源未知
                </span>
              )}
              {/* 主标签说「这条在说什么」：缺陷段还是额外要求段，比长度档有用得多 */}
              <span
                class={cn(
                  'rounded px-1.5 py-px text-[10.5px] font-medium leading-4',
                  itemIntentGroup(item.kind) === 'defect' ? 'bg-warning/10 text-warning' : 'bg-primary/10 text-primary',
                )}
                title="决定注入时挂哪个段标题"
              >
                {itemIntentLabel(item.kind)}
              </span>
              {item.kind ? (
                <span class="font-mono text-[10px] leading-4 text-foreground-disabled">{item.kind}</span>
              ) : null}
              {item.component ? (
                <span
                  class="max-w-[220px] truncate rounded bg-primary/5 px-1.5 py-px font-mono text-[10px] leading-4 text-primary"
                  title={item.propPath ? `${item.component} · ${item.propPath}` : item.component}
                >
                  {item.component}
                </span>
              ) : null}
              <span class="flex-1" />
              {item.layers.map((layer) => (
                <span
                  key={layer}
                  title={ITEM_LAYER_HINT[layer]}
                  class="rounded border border-border-light px-1 py-px text-[10px] leading-4 text-foreground-secondary"
                >
                  {ITEM_LAYER_LABEL[layer]}
                </span>
              ))}
              {isRetired ? (
                <span class="inline-flex shrink-0 items-center rounded-full bg-background-active px-2 py-[1px] text-[10.5px] leading-4 text-foreground-secondary">
                  {itemRetiredText(item)}
                </span>
              ) : (
                <span
                  class={cn(
                    'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-[1px] text-[10.5px] leading-4',
                    ITEM_VERDICT_CLASS[item.verdict],
                  )}
                  title={itemVerdictDetail(item)}
                >
                  {item.verdict === 'effective' ? <TrendingUp class="size-3" /> : null}
                  {item.verdict === 'worse' ? <TrendingDown class="size-3" /> : null}
                  {itemVerdictText(item)}
                </span>
              )}
            </div>

            {textMissing ? (
              <p class="m-0 flex items-start gap-1.5 rounded-lg bg-warning/10 px-2.5 py-1.5 text-[12px] leading-5 text-warning">
                <TriangleAlert class="mt-0.5 size-3.5 shrink-0" />
                还没有正文。启用前必须补一句 —— 点「补一句并启用」。
              </p>
            ) : (
              <p class="m-0 text-[12.5px] leading-5 text-foreground-emphasis">{item.text}</p>
            )}

            {item.verdict === 'unmeasurable' && item.effectNote ? (
              <p class="m-0 text-[11px] leading-4 text-foreground-secondary">不可度量：{item.effectNote}</p>
            ) : null}

            <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10.5px] leading-4 text-foreground-disabled">
              {/* 注入次数单独成徽标：「已注入」是漏斗第三段的同一口径，必须能在行里对上 */}
              <span
                class={cn(
                  'shrink-0 rounded px-1.5 py-px font-medium leading-4',
                  itemInjectionState(item) === 'injected' && 'bg-primary/10 text-primary',
                  // 生效却一次没被读过 = 没被投递出去，值得看一眼
                  itemInjectionState(item) === 'idle' && 'bg-warning/15 text-warning',
                  itemInjectionState(item) === 'dormant' && 'bg-background-active text-foreground-disabled',
                )}
                title="累计被注入进提示词的次数（单调递增）；生效 ≠ 一定被读过"
              >
                {itemInjectionText(item)}
              </span>
              <span class="min-w-0 flex-1 truncate" title={metaText(item)}>
                {metaText(item)}
              </span>
              {item.note ? (
                <span class="max-w-[240px] truncate" title={item.note}>
                  备注：{item.note}
                </span>
              ) : null}
              {item.evidence?.samples.length ? (
                <button
                  type="button"
                  class="inline-flex shrink-0 cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-[10.5px] text-primary"
                  onClick={() => toggleEvidence(item.id)}
                >
                  <Eye class="size-3" />
                  {evidenceOpen ? '收起证据' : '证据'}
                </button>
              ) : null}
              {item.history.length ? (
                <button
                  type="button"
                  class="inline-flex shrink-0 cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-[10.5px] text-primary"
                  onClick={() => toggleHistory(item.id)}
                >
                  <History class="size-3" />
                  {historyOpen ? '收起记录' : `生命周期 ${item.history.length}`}
                </button>
              ) : null}

              {isRetired ? (
                <span class="flex shrink-0 items-center gap-1">
                  {canManage.value ? (
                    <Button
                      type="primary"
                      class={smallButtonClass}
                      disabled={!item.canActivate || deciding.value === item.id}
                      // 原因文案由后端给，直接显示，不要自己编
                      title={item.cannotActivateReason ?? undefined}
                      onClick={() => void decide(item, 'activate')}
                    >
                      恢复
                    </Button>
                  ) : null}
                  {item.revivedCount > 0 ? (
                    <span class="text-[10.5px] leading-4 text-foreground-disabled">
                      已恢复 {item.revivedCount} 次{item.lastRevivedBy ? `，最近由 ${item.lastRevivedBy}` : ''}
                    </span>
                  ) : null}
                </span>
              ) : null}

              {canManage.value && !isRetired ? (
                <span class="flex shrink-0 items-center gap-1">
                  {item.status === 'pending' ? (
                    <>
                      <Button
                        type="primary"
                        class={smallButtonClass}
                        // 空正文走「补一句并启用」，那时 canActivate 必然是 false，不能用它禁用
                        disabled={(item.canActivate === false && !textMissing) || deciding.value === item.id}
                        title={textMissing ? undefined : (item.cannotActivateReason ?? undefined)}
                        onClick={() => void decide(item, 'activate')}
                      >
                        {textMissing ? '补一句并启用' : '启用'}
                      </Button>
                      <Button
                        class={smallButtonClass}
                        disabled={deciding.value === item.id}
                        onClick={() => void decide(item, 'ignore')}
                      >
                        忽略
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button
                        class={smallButtonClass}
                        title="检查这一条这次会不会被注入（同页头「预览注入」，但会直接给出这一条的结论）"
                        onClick={() => openPreview(item)}
                      >
                        <Eye class="size-3" />
                        这条会被注入吗
                      </Button>
                      <Button
                        class={smallButtonClass}
                        disabled={deciding.value === item.id}
                        onClick={() => void decide(item, 'retire')}
                      >
                        停用
                      </Button>
                    </>
                  )}
                  {editable ? (
                    <Button class={smallButtonClass} onClick={() => openEdit(item)}>
                      <Pencil class="size-3" />
                      编辑
                    </Button>
                  ) : null}
                </span>
              ) : null}
            </div>

            {historyOpen && item.history.length ? (
              <div class="flex flex-col gap-1 rounded-lg border border-border-light bg-background-subtle/40 px-2.5 py-2">
                {item.history.map((entry, index) => (
                  <span
                    key={`${entry.event}-${entry.at}-${index}`}
                    class="flex items-baseline gap-1.5 text-[10.5px] leading-4"
                  >
                    <span
                      class={cn(
                        'shrink-0 rounded px-1.5 py-px font-medium',
                        HISTORY_EVENT_CLASS[entry.event] ?? 'bg-background-active text-foreground-secondary',
                      )}
                    >
                      {HISTORY_EVENT_LABEL[entry.event] ?? entry.event}
                    </span>
                    <span class="shrink-0 tabular-nums text-foreground-disabled">{entry.at}</span>
                    {entry.by ? <span class="text-foreground-secondary">by {entry.by}</span> : null}
                    {entry.reason ? (
                      <span class="min-w-0 flex-1 truncate text-foreground-disabled" title={entry.reason}>
                        {entry.reason}
                      </span>
                    ) : null}
                  </span>
                ))}
              </div>
            ) : null}

            {evidenceOpen && item.evidence ? (
              <div class="flex flex-col gap-0.5 rounded-lg border border-border-light bg-background-subtle/40 px-2.5 py-2">
                {item.evidence.runId ? (
                  <span class="text-[10.5px] leading-4 text-foreground-disabled">来源 run {item.evidence.runId}</span>
                ) : null}
                {item.evidence.samples.map((sample) => (
                  <span key={sample} class="font-mono text-[11px] leading-4 text-foreground-secondary">
                    {sample}
                  </span>
                ))}
                {item.appliesTo.length ? (
                  <span class="text-[10.5px] leading-4 text-foreground-disabled">
                    适用场景：{item.appliesTo.join(' / ')}
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      );
    };

    const renderSection = (status: ItemStatus, items: Item[]) => {
      const selectable = status !== 'retired';
      const selectedSet = status === 'pending' ? pendingSelected : activeSelected;
      const selectedCount = selectable ? selectedSet.value.size : 0;
      const allSelected = items.length > 0 && selectedCount === items.length;
      const collapsed = status === 'retired' && !retiredOpen.value;

      return (
        <section
          key={status}
          class="flex shrink-0 flex-col overflow-hidden rounded-xl border border-border-light bg-background-white"
        >
          <header class="flex flex-wrap items-center gap-2 border-b border-border-light bg-background-subtle/40 px-3.5 py-2">
            <span class={cn('size-1.5 shrink-0 rounded-full', statusRailClass[status])} />
            <span class="text-[12px] font-semibold leading-5 text-foreground-emphasis">
              {ITEM_STATUS_LABEL[status]}
            </span>
            <span class="rounded-full bg-background-active px-1.5 text-[10.5px] tabular-nums text-foreground-secondary">
              {items.length}
            </span>
            <span class="hidden text-[10.5px] leading-4 text-foreground-disabled sm:inline">
              {ITEM_STATUS_DESC[status]}
            </span>
            {status === 'active' && items.length ? (
              <span class="hidden text-[10.5px] leading-4 text-foreground-disabled sm:inline">
                · 已注入 {items.filter((item) => item.injectionCount > 0).length} · 未注入{' '}
                {items.filter((item) => item.injectionCount === 0).length}
              </span>
            ) : null}
            <span class="flex-1" />

            {selectedCount ? (
              <>
                <span class="text-[10.5px] text-foreground-secondary">已选 {selectedCount} 条</span>
                {status === 'pending' ? (
                  <>
                    <Button
                      type="primary"
                      class={smallButtonClass}
                      disabled={batchBusy.value}
                      onClick={() => void runBatch('pending', 'activate')}
                    >
                      批量启用
                    </Button>
                    <Button
                      class={smallButtonClass}
                      disabled={batchBusy.value}
                      onClick={() => void runBatch('pending', 'ignore')}
                    >
                      批量忽略
                    </Button>
                  </>
                ) : (
                  <Button
                    class={smallButtonClass}
                    disabled={batchBusy.value}
                    onClick={() => void runBatch('active', 'retire')}
                  >
                    批量停用
                  </Button>
                )}
                <button
                  type="button"
                  class="cursor-pointer border-0 bg-transparent p-0 text-[10.5px] text-foreground-disabled hover:text-foreground"
                  onClick={() => (selectedSet.value = new Set())}
                >
                  取消
                </button>
              </>
            ) : selectable && items.length ? (
              <label class="flex cursor-pointer items-center gap-1 text-[10.5px] text-foreground-disabled">
                <ElCheckbox
                  modelValue={allSelected}
                  onChange={(value: string | number | boolean) =>
                    toggleSelectAll(status as 'pending' | 'active', items, Boolean(value))
                  }
                />
                全选
              </label>
            ) : null}

            {status === 'retired' ? (
              <button
                type="button"
                class="cursor-pointer border-0 bg-transparent p-0 text-[10.5px] text-primary"
                onClick={() => (retiredOpen.value = !retiredOpen.value)}
              >
                {retiredOpen.value ? '收起' : '展开'}
              </button>
            ) : null}
          </header>

          {collapsed ? null : items.length ? (
            <div class="divide-y divide-border-light">{items.map((item) => renderRow(item))}</div>
          ) : loading.value ? null : (
            <div class="flex items-center justify-center py-10">
              <EmptyState
                description={
                  status === 'pending' ? '没有待处理项' : status === 'active' ? '还没有生效项' : '没有已停用项'
                }
                hint={
                  status === 'pending'
                    ? '真实失败会由挖掘器汇入这里；点右上「立即挖掘」可以不等定时任务。'
                    : status === 'active'
                      ? '待处理项启用后会出现在这里，并开始注入后续生成。'
                      : '停用 / 忽略 / 效果回退的项会留在这里作为记录，不会复活。'
                }
              />
            </div>
          )}
        </section>
      );
    };

    return () => (
      <TabPanelPage>
        <ListPanel
          title="记忆"
          description="记住了什么、最近有没有用上：所有能改生成行为的内容只有这一个来源"
          icon={Bot}
        >
          {{
            titleExtra: () => props.titleExtra?.(),
            badge: () => (
              <span class="flex flex-wrap items-center gap-1">
                <span class="inline-flex items-center gap-1 rounded-full bg-warning/10 px-2 py-0.5 text-[11px] leading-4 text-warning">
                  待处理 <span class="font-semibold tabular-nums">{stats.value?.counts.pending ?? 0}</span>
                </span>
                <span class="inline-flex items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 text-[11px] leading-4 text-success">
                  生效中 <span class="font-semibold tabular-nums">{stats.value?.counts.active ?? 0}</span>
                </span>
                <span class="inline-flex items-center gap-1 rounded-full bg-background-active px-2 py-0.5 text-[11px] leading-4 text-foreground-secondary">
                  已停用 <span class="font-semibold tabular-nums">{stats.value?.counts.retired ?? 0}</span>
                </span>
                {stats.value ? (
                  <span
                    class={cn(
                      'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] leading-4',
                      stats.value.enabled ? 'bg-primary/10 text-primary' : 'bg-danger/10 text-danger',
                    )}
                  >
                    注入：
                    <span class="font-semibold">{stats.value.enabled ? '开' : '关'}</span>
                  </span>
                ) : null}
              </span>
            ),
            actions: () => (
              <>
                <Button disabled={loading.value} onClick={() => openPreview()}>
                  <Eye class="size-3.5" />
                  预览注入
                </Button>
                {canManage.value ? (
                  <>
                    <Button disabled={applying.value || loading.value} onClick={() => void applyEffects()}>
                      <Activity class={cn('size-3.5', applying.value && 'animate-pulse')} />
                      效果回写
                    </Button>
                    <Button disabled={refreshing.value || loading.value} onClick={() => void refreshNow()}>
                      <RefreshCw class={cn('size-3.5', refreshing.value && 'animate-spin')} />
                      立即挖掘
                    </Button>
                    <Button type="primary" onClick={openCreate}>
                      <Plus class="size-3.5" />
                      新增
                    </Button>
                  </>
                ) : null}
                <Button disabled={loading.value} onClick={load}>
                  <RefreshCw class={cn('size-3.5', loading.value && 'animate-spin')} />
                  刷新
                </Button>
              </>
            ),
            default: () => (
              <>
                {injectionOff.value ? (
                  <div class="flex shrink-0 items-start gap-1.5 border-b border-danger/30 bg-danger/[0.05] px-5 py-2.5 text-[11.5px] leading-4.5 text-danger">
                    <TriangleAlert class="mt-0.5 size-3.5 shrink-0" />
                    <span class="min-w-0 flex-1">
                      记忆注入已全局关闭 —— 以下记忆不会进入生成（配置项 `ai.lessons.enabled`）。
                    </span>
                  </div>
                ) : null}

                <div class="flex min-h-0 flex-1">
                  <aside class="hidden w-[288px] shrink-0 flex-col gap-4 overflow-y-auto border-r border-border-light px-4 py-3.5 editor-thin-scroll xl:flex">
                    <ItemsFunnel
                      pending={pending.value}
                      active={active.value}
                      retired={retired.value}
                      loading={loading.value}
                    />

                    <section class="flex flex-col gap-1.5 border-t border-border-light pt-3">
                      <div class="flex items-baseline gap-2">
                        <span class="text-[12px] font-semibold leading-5 text-foreground-emphasis">生效来源</span>
                        <span class="flex-1" />
                        <span class="text-[10px] leading-4 text-foreground-disabled">
                          {stats.value?.counts.active ?? 0} 条
                        </span>
                      </div>
                      {sourceRows.value.map((row) => (
                        <div key={row.source} class="flex items-center gap-2" title={ITEM_SOURCE_HINT[row.source]}>
                          <span class="w-14 shrink-0 text-[10.5px] leading-4 text-foreground-secondary">
                            {row.label}
                          </span>
                          <span class="h-1.5 flex-1 overflow-hidden rounded-full bg-background-active">
                            <span
                              class={cn('block h-full rounded-full', sourceBarClass[row.source])}
                              style={{ width: row.width }}
                            />
                          </span>
                          <span class="w-4 shrink-0 text-right text-[10.5px] tabular-nums text-foreground-secondary">
                            {row.count}
                          </span>
                        </div>
                      ))}
                    </section>

                    <section class="flex flex-col gap-1.5 border-t border-border-light pt-3">
                      <span class="text-[12px] font-semibold leading-5 text-foreground-emphasis">投递情况</span>
                      <div class="flex items-center justify-between text-[10.5px] leading-4 text-foreground-secondary">
                        <span>生效中（已启用）</span>
                        <span class="font-semibold tabular-nums text-foreground-emphasis">{active.value.length}</span>
                      </div>
                      <div class="flex items-center justify-between text-[10.5px] leading-4 text-foreground-secondary">
                        <span>其中已注入过</span>
                        <span class="font-semibold tabular-nums text-primary">
                          {active.value.filter((item) => item.injectionCount > 0).length}
                        </span>
                      </div>
                      <div class="flex items-center justify-between text-[10.5px] leading-4 text-foreground-secondary">
                        <span>生效但没被读过</span>
                        <span
                          class={cn(
                            'font-semibold tabular-nums',
                            active.value.some((item) => item.injectionCount === 0)
                              ? 'text-warning'
                              : 'text-foreground-emphasis',
                          )}
                        >
                          {active.value.filter((item) => item.injectionCount === 0).length}
                        </span>
                      </div>
                      {active.value.some((item) => item.injectionCount === 0) ? (
                        <p class="m-0 text-[10px] leading-4 text-warning">
                          生效只代表已启用；这 {active.value.filter((item) => item.injectionCount === 0).length}{' '}
                          条还没有任何一次生成读过它。
                        </p>
                      ) : null}
                    </section>

                    <section class="flex flex-col gap-1 border-t border-border-light pt-3 text-[10.5px] leading-4 text-foreground-disabled">
                      <span class="text-[12px] font-semibold leading-5 text-foreground-emphasis">口径</span>
                      <span>待处理不会注入；只有「生效中」才会进入生成上下文。</span>
                      <span>人工项永不被机器改动；自动项的正文由挖掘器维护。</span>
                      <span>已停用可以恢复；恢复后重新开始观察（累计注入次数不清零）。</span>
                    </section>
                  </aside>

                  <div class="flex min-w-0 flex-1 flex-col">
                    <div class="flex shrink-0 flex-wrap items-center gap-2.5 border-b border-border-light px-5 py-2.5">
                      <ElSelect
                        modelValue={intentFilter.value}
                        clearable
                        placeholder="全部语义"
                        class="w-32!"
                        onChange={(value: 'defect' | 'requirement' | '') => (intentFilter.value = value || '')}
                      >
                        {INTENT_FILTER_OPTIONS.map((option) => (
                          <ElOption key={option.value} label={option.label} value={option.value} />
                        ))}
                      </ElSelect>
                      <ElSelect
                        modelValue={sourceFilter.value}
                        clearable
                        placeholder="全部来源"
                        class="w-32!"
                        onChange={(value: ItemSource | '') => {
                          sourceFilter.value = value || '';
                          void load();
                        }}
                      >
                        {SOURCE_OPTIONS.map((source) => (
                          <ElOption key={source} label={ITEM_SOURCE_LABEL[source]} value={source} />
                        ))}
                      </ElSelect>
                      <ElSelect
                        modelValue={injectionFilter.value}
                        class="w-32!"
                        onChange={(value: 'all' | 'injected' | 'none') => {
                          injectionFilter.value = value || 'all';
                        }}
                      >
                        <ElOption label="全部注入情况" value="all" />
                        <ElOption label="已注入过" value="injected" />
                        <ElOption label="还没注入" value="none" />
                      </ElSelect>
                      {filtered.value ? (
                        <span class="text-[10.5px] leading-4 text-foreground-disabled">已筛选</span>
                      ) : null}
                      <span class="flex-1" />
                      <span class="text-[10.5px] leading-4 text-foreground-disabled">
                        共 {pendingShown.value.length + activeShown.value.length + retiredShown.value.length} 条
                      </span>
                    </div>

                    <div class="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 py-3.5 editor-thin-scroll">
                      <MemoryUsagesPanel revision={usagesRevision.value} />
                      {loadFailed.value ? (
                        <div class="flex shrink-0 flex-col items-center justify-center gap-2 rounded-xl border border-danger/30 bg-danger/[0.04] py-10">
                          <EmptyState
                            description="台账加载失败"
                            hint="后端接口不可用（或权限未同步）。点「刷新」重试；这不是「没有条目」。"
                          />
                          <Button class="h-7! px-2.5! text-[11.5px]!" disabled={loading.value} onClick={load}>
                            重试
                          </Button>
                        </div>
                      ) : (
                        <>
                          {renderSection('pending', pendingShown.value)}
                          {renderSection('active', activeShown.value)}
                          {renderSection('retired', retiredShown.value)}
                        </>
                      )}
                    </div>

                    <div class={panelFooterTipClass}>
                      <span>自动项由挖掘器维护正文，只有人工项与待处理项能编辑。</span>
                      <span>「收入」不是复制数据：挖掘器把质量/评测的失败聚成这里的一条。</span>
                    </div>
                  </div>
                </div>
              </>
            ),
          }}
        </ListPanel>

        <ItemsPreviewDialog
          modelValue={previewVisible.value}
          initialLayer={previewLayer.value}
          focusItem={previewFocus.value}
          onUpdate:modelValue={(value: boolean) => (previewVisible.value = value)}
        />

        <ItemFormDialog
          modelValue={formVisible.value}
          item={formItem.value}
          saving={saving.value}
          onUpdate:modelValue={(value: boolean) => (formVisible.value = value)}
          onSubmit={(payload: ItemFormPayload) => void submitForm(payload)}
        />
      </TabPanelPage>
    );
  },
});
