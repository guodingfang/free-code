import { computed, defineComponent, onMounted, PropType, ref } from 'vue';
import { ElMessage, ElMessageBox, ElTag } from 'element-plus';
import Bot from '~icons/lucide/bot';
import Eye from '~icons/lucide/eye';
import EyeOff from '~icons/lucide/eye-off';
import FlaskConical from '~icons/lucide/flask-conical';
import GraduationCap from '~icons/lucide/graduation-cap';
import RefreshCw from '~icons/lucide/refresh-cw';
import TriangleAlert from '~icons/lucide/triangle-alert';
import { Button, Dialog, TabPanelPage } from '@free-code/ui';
import {
  decideLessonApi,
  listLessonsApi,
  previewLessonsApi,
  refreshLessonsApi,
  getLessonStatsApi,
  type Lesson,
  type LessonLayer,
  type LessonPreview,
  type LessonStats,
  type LessonStatus,
  type LessonVerdict,
} from '@/api';
import EmptyState from '@/components/EmptyState';
import { ListPanel, countChipClass, countChipValueClass } from '@/components/list';
import { hasAuth } from '@/router/utils/auth';
import { cn } from '@/utils/cn';
import { toPercent } from '../utils';
import { panelFooterTipClass } from '../styles';

/** 写操作需要 manage 权限；只读列表也需要，但那是登录态即有的 */
const MANAGE_PERMISSION = 'ai:eval:manage';

const STATUS_LABEL: Record<LessonStatus, string> = {
  draft: '草稿',
  active: '生效中',
  retired: '已退役',
  graduated: '已毕业',
};

const STATUS_TAG: Record<LessonStatus, 'primary' | 'success' | 'info' | 'warning'> = {
  draft: 'warning',
  active: 'success',
  retired: 'info',
  graduated: 'primary',
};

const VERDICT_STYLE: Record<LessonVerdict, { text: string; cls: string }> = {
  pending: { text: '观察中', cls: 'bg-background-subtle text-foreground-secondary' },
  effective: { text: '有效', cls: 'bg-success/10 text-success' },
  no_effect: { text: '无变化', cls: 'bg-background-subtle text-foreground-secondary' },
  worse: { text: '更差', cls: 'bg-danger/10 text-danger' },
  unknown: { text: '无法判定', cls: 'bg-background-subtle text-foreground-disabled' },
};

/** 效果需要至少这么多次注入才能判 */
const VERDICT_MIN_INJECTIONS = 30;

/**
 * 状态机（前端按它禁用按钮，避免让用户点了收到 1200）：
 * draft → activate / retire；active → retire / graduate；retired、graduated 无操作。
 */
const ALLOWED_ACTIONS: Record<LessonStatus, Array<'activate' | 'retire' | 'graduate'>> = {
  draft: ['activate', 'retire'],
  active: ['retire', 'graduate'],
  retired: [],
  graduated: [],
};

/** 三层预览：注入点是不同的，用户需要能分别看 */
const PREVIEW_TABS: Array<{ value: LessonLayer; label: string; scene: string }> = [
  { value: 'act', label: '生成', scene: 'page_generate_from_plan' },
  { value: 'plan', label: '规划', scene: 'page_generate_from_plan' },
  { value: 'reason', label: '决策', scene: 'page_generate_from_plan' },
];

export interface LessonsPanelProps {
  titleExtra?: () => any;
}

/**
 * 规则台账：机器从失败里挖出来的约束，可预览、可启用、可退役。
 *
 * 这一屏回答的问题是「模型现在被喂了什么、这些约束有没有用」，
 * 所以每条都要显示证据与注入次数 —— 只列正文等于让人无法判断该不该启用。
 */
export default defineComponent({
  name: 'AiQualityLessonsPanel',
  props: {
    /** 父级传入的分段控件：放在标题位，避免标题与分段各占一行 */
    titleExtra: { type: Function as PropType<() => any>, default: undefined },
  },
  setup(props) {
    const list = ref<Lesson[]>([]);
    const stats = ref<LessonStats | null>(null);
    const loading = ref(false);
    const deciding = ref('');
    const refreshing = ref(false);
    /** 空字符串 = 全部状态 */
    const statusFilter = ref<LessonStatus | ''>('');
    /** 展开证据的行 id */
    const expanded = ref<Set<string>>(new Set());

    const previewVisible = ref(false);
    const previewLayer = ref<LessonLayer>('act');
    const previewLoading = ref(false);
    const preview = ref<LessonPreview | null>(null);

    const canManage = computed(() => hasAuth(MANAGE_PERMISSION));
    const injectionOff = computed(() => stats.value != null && !stats.value.enabled);

    const load = async () => {
      loading.value = true;
      try {
        const [listResult, statsResult] = await Promise.allSettled([
          listLessonsApi({ status: statusFilter.value }),
          getLessonStatsApi(),
        ]);
        list.value = listResult.status === 'fulfilled' ? listResult.value.list : [];
        stats.value = statsResult.status === 'fulfilled' ? statsResult.value : null;
      } finally {
        loading.value = false;
      }
    };

    onMounted(load);

    const switchStatus = (value: LessonStatus | '') => {
      if (statusFilter.value === value) return;
      statusFilter.value = value;
      void load();
    };

    const toggleEvidence = (id: string) => {
      const next = new Set(expanded.value);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      expanded.value = next;
    };

    const decide = async (item: Lesson, action: 'activate' | 'retire' | 'graduate') => {
      if (deciding.value) return;
      const label = action === 'activate' ? '启用' : action === 'retire' ? '退役' : '标记毕业';
      const detail =
        action === 'activate'
          ? '启用后这条约束会进入后续生成/规划的注入上下文。'
          : action === 'retire'
            ? '退役后不再注入，且不能直接复活（要复活请重新挖一条）。'
            : '毕业表示这条约束已经稳定生效、不再需要作为「新发现」跟踪。';
      try {
        await ElMessageBox.confirm(
          `确定要${label}这条规则吗？\n\n「${item.text.slice(0, 40)}${item.text.length > 40 ? '…' : ''}」\n\n${detail}`,
          `${label}规则`,
          { type: 'warning', confirmButtonText: label, cancelButtonText: '取消' },
        );
      } catch {
        return;
      }
      deciding.value = item.id;
      try {
        await decideLessonApi({ id: item.id, action });
        ElMessage.success(`已${label}`);
        await load();
      } catch {
        // 1200（状态不对）等错误已由请求层提示；刷新一次让界面回到真实状态
        await load();
      } finally {
        deciding.value = '';
      }
    };

    const openPreview = async (layer: LessonLayer) => {
      previewLayer.value = layer;
      previewVisible.value = true;
      await loadPreview();
    };

    const loadPreview = async () => {
      previewLoading.value = true;
      try {
        const tab = PREVIEW_TABS.find((item) => item.value === previewLayer.value);
        preview.value = await previewLessonsApi({
          layer: previewLayer.value,
          scene: tab?.scene ?? 'page_generate_from_plan',
          message: '做一个持仓明细页面',
        });
      } catch {
        preview.value = null;
      } finally {
        previewLoading.value = false;
      }
    };

    const switchPreviewLayer = (layer: LessonLayer) => {
      if (previewLayer.value === layer) return;
      previewLayer.value = layer;
      void loadPreview();
    };

    const refreshNow = async () => {
      if (refreshing.value) return;
      refreshing.value = true;
      try {
        const result = await refreshLessonsApi(7);
        if (result) {
          ElMessage.success(`已挖取：新增 ${result.created} · 刷新 ${result.refreshed} · 跳过 ${result.skipped}`);
        }
        await load();
      } finally {
        refreshing.value = false;
      }
    };

    /** 效果列：注入次数不到门槛就说「观察中」，不要给一个没意义的百分比 */
    const effectText = (item: Lesson) => {
      if (item.verdict === 'pending') {
        const remain = Math.max(0, VERDICT_MIN_INJECTIONS - item.injectionCount);
        return remain > 0 ? `观察中（还需 ${remain} 次注入）` : '观察中';
      }
      if (item.effectDelta == null) return VERDICT_STYLE[item.verdict].text;
      const sign = item.effectDelta >= 0 ? '+' : '';
      return `${sign}${toPercent(item.effectDelta)}pt`;
    };

    const evidenceText = (item: Lesson) => {
      const ev = item.evidence;
      if (!ev) return `近 ${item.evidenceDays} 天出现 ${item.evidenceCount} 次`;
      return `近 ${item.evidenceDays} 天出现 ${ev.count} 次${ev.check ? ` · 检查项 ${ev.check}` : ''}`;
    };

    return () => (
      <TabPanelPage>
        <ListPanel
          title="规则台账"
          description="机器从失败里挖出来的约束：可预览模型会读到什么，再决定启用或退役"
          icon={Bot}
        >
          {{
            titleExtra: () => props.titleExtra?.(),
            badge: () => (
              <span class={countChipClass}>
                生效 <span class={countChipValueClass}>{stats.value?.counts.active ?? 0}</span> · 草稿{' '}
                {stats.value?.counts.draft ?? 0}
              </span>
            ),
            actions: () => (
              <>
                <Button disabled={previewLoading.value} onClick={() => void openPreview(previewLayer.value)}>
                  <FlaskConical class="size-3.5" />
                  预览注入
                </Button>
                {canManage.value ? (
                  <Button disabled={refreshing.value || loading.value} onClick={refreshNow}>
                    <RefreshCw class={cn('size-3.5', refreshing.value && 'animate-spin')} />
                    立即挖取
                  </Button>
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
                  <div class="flex shrink-0 items-start gap-1.5 border-b border-border-light bg-warning/[0.06] px-5 py-2.5 text-[11.5px] leading-4.5 text-warning">
                    <TriangleAlert class="mt-0.5 size-3.5 shrink-0" />
                    <span class="min-w-0 flex-1">
                      规则注入已关闭（配置项）：即使这里有「生效中」的规则，也不会进入生成上下文。
                    </span>
                  </div>
                ) : null}

                <div class="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-border-light px-5 py-2">
                  {(
                    [
                      { value: '', label: '全部' },
                      { value: 'draft', label: STATUS_LABEL.draft },
                      { value: 'active', label: STATUS_LABEL.active },
                      { value: 'retired', label: STATUS_LABEL.retired },
                      { value: 'graduated', label: STATUS_LABEL.graduated },
                    ] as Array<{ value: LessonStatus | ''; label: string }>
                  ).map((tab) => (
                    <button
                      key={tab.value || 'all'}
                      type="button"
                      data-active={statusFilter.value === tab.value}
                      class={cn(
                        'inline-flex cursor-pointer items-center gap-1 rounded-lg border-0 bg-transparent px-2.5 py-1 font-[inherit] text-[11.5px]',
                        'text-foreground-secondary transition-colors hover:text-foreground',
                        'data-[active=true]:bg-primary/10 data-[active=true]:font-medium data-[active=true]:text-primary',
                      )}
                      onClick={() => switchStatus(tab.value)}
                    >
                      {tab.label}
                      {tab.value ? (
                        <span class="text-[10.5px] tabular-nums text-foreground-disabled">
                          {stats.value?.counts[tab.value] ?? 0}
                        </span>
                      ) : null}
                    </button>
                  ))}
                </div>

                {list.value.length === 0 && !loading.value ? (
                  <div class="flex flex-1 items-center justify-center py-12">
                    <EmptyState
                      description="还没有挖到规则"
                      hint="规则从失败样本里挖：同一类问题出现 ≥3 次才会成为候选。也可以点右上「立即挖取」跑一次。"
                    />
                  </div>
                ) : (
                  <div class="flex flex-col gap-2 px-5 py-3">
                    {list.value.map((item) => {
                      const actions = ALLOWED_ACTIONS[item.status];
                      const isOpen = expanded.value.has(item.id);
                      return (
                        <article
                          key={item.id}
                          class="flex flex-col gap-1.5 rounded-xl border border-border-light bg-background-white p-3.5"
                        >
                          <div class="flex flex-wrap items-center gap-2">
                            <ElTag size="small" type={STATUS_TAG[item.status]}>
                              {STATUS_LABEL[item.status]}
                            </ElTag>
                            {/* tier 决定要不要人判断：mechanical 可自动启用，judgment 必须人工 */}
                            <ElTag size="small" type={item.tier === 'mechanical' ? 'info' : 'warning'} effect="plain">
                              {item.tier === 'mechanical' ? '自动' : '需人工'}
                            </ElTag>
                            <span class="rounded bg-background-subtle px-1.5 py-px font-mono text-[10.5px] text-foreground-secondary">
                              {item.kind}
                            </span>
                            <span class="flex-1" />
                            <span
                              class={cn(
                                'inline-flex shrink-0 rounded-full px-2 py-[1px] text-[11px]',
                                VERDICT_STYLE[item.verdict].cls,
                              )}
                            >
                              {effectText(item)}
                            </span>
                          </div>

                          {/* 正文不截断到看不全：它是这条规则的全部内容 */}
                          <p class="m-0 text-[13px] leading-5 text-foreground-emphasis">{item.text}</p>

                          <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] leading-4 text-foreground-disabled">
                            <span>已注入 {item.injectionCount} 次</span>
                            <span>{evidenceText(item)}</span>
                            {item.lastInjectedAt ? <span>上次注入 {item.lastInjectedAt}</span> : null}
                            {item.retiredReason ? <span>退役原因：{item.retiredReason}</span> : null}
                            {item.evidence ? (
                              <button
                                type="button"
                                class="inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-[11px] text-primary"
                                onClick={() => toggleEvidence(item.id)}
                              >
                                {isOpen ? <EyeOff class="size-3" /> : <Eye class="size-3" />}
                                {isOpen ? '收起证据' : '查看证据'}
                              </button>
                            ) : null}
                          </div>

                          {isOpen && item.evidence ? (
                            <div class="flex flex-col gap-1 rounded-base border border-border-light bg-background-subtle/40 px-2.5 py-2">
                              <span class="text-[11px] leading-4 text-foreground-secondary">
                                {item.evidence.runId ? `来自 run ${item.evidence.runId}` : '证据样例'}
                              </span>
                              {item.evidence.samples.length ? (
                                <ul class="m-0 flex list-none flex-col gap-0.5 p-0">
                                  {item.evidence.samples.map((sample) => (
                                    <li key={sample} class="font-mono text-[11px] leading-4 text-foreground-secondary">
                                      {sample}
                                    </li>
                                  ))}
                                </ul>
                              ) : null}
                              {item.appliesTo.length ? (
                                <span class="text-[10.5px] leading-4 text-foreground-disabled">
                                  适用场景：{item.appliesTo.join(' / ')}
                                </span>
                              ) : null}
                            </div>
                          ) : null}

                          {canManage.value && actions.length ? (
                            <div class="flex flex-wrap items-center gap-2">
                              {actions.includes('activate') ? (
                                <Button
                                  type="primary"
                                  disabled={deciding.value === item.id}
                                  onClick={() => void decide(item, 'activate')}
                                >
                                  启用
                                </Button>
                              ) : null}
                              {actions.includes('graduate') ? (
                                <Button
                                  disabled={deciding.value === item.id}
                                  onClick={() => void decide(item, 'graduate')}
                                >
                                  <GraduationCap class="size-3.5" />
                                  标记毕业
                                </Button>
                              ) : null}
                              {actions.includes('retire') ? (
                                <Button
                                  disabled={deciding.value === item.id}
                                  onClick={() => void decide(item, 'retire')}
                                >
                                  退役
                                </Button>
                              ) : null}
                            </div>
                          ) : null}
                        </article>
                      );
                    })}
                  </div>
                )}

                <div class={panelFooterTipClass}>
                  <span>
                    规则从失败样本挖出：同一类问题出现 ≥3 次才成为候选。机械类（语法/属性名）可自动启用，
                    判断类（需求/数据绑定）必须人工确认——它们的正文来自模型对失败的解释，可能不准确。
                  </span>
                </div>
              </>
            ),
          }}
        </ListPanel>

        {/* 预览：唯一能让人在上线前看到「模型会读到什么」的入口 */}
        <Dialog
          modelValue={previewVisible.value}
          title="预览注入内容"
          width="720px"
          contentHeight="70vh"
          appendToBody
          onUpdate:modelValue={(value: boolean) => (previewVisible.value = value)}
        >
          {{
            default: () => (
              <div class="flex flex-col gap-2 px-5">
                <div class="flex flex-wrap items-center gap-2">
                  {PREVIEW_TABS.map((tab) => (
                    <button
                      key={tab.value}
                      type="button"
                      data-active={previewLayer.value === tab.value}
                      class={cn(
                        'cursor-pointer rounded-lg border-0 bg-transparent px-2.5 py-1 font-[inherit] text-[11.5px]',
                        'text-foreground-secondary hover:text-foreground',
                        'data-[active=true]:bg-primary/10 data-[active=true]:font-medium data-[active=true]:text-primary',
                      )}
                      onClick={() => switchPreviewLayer(tab.value)}
                    >
                      {tab.label}
                    </button>
                  ))}
                  <span class="flex-1" />
                  {preview.value ? (
                    <span class="text-[10.5px] text-foreground-disabled">
                      {preview.value.count} 条 · {preview.value.chars} 字 · 上限 {preview.value.maxLessons} 条
                    </span>
                  ) : null}
                </div>

                {previewLoading.value ? (
                  <p class="m-0 text-[12px] text-foreground-secondary">读取中…</p>
                ) : preview.value && preview.value.lessons.length ? (
                  <div class="flex flex-col gap-2">
                    {preview.value.lessons.map((item) => (
                      <div key={item.id} class="rounded-base border border-border-light bg-background-subtle/40 p-2.5">
                        <div class="mb-1 flex items-center gap-1.5">
                          <span class="rounded bg-background-active px-1.5 py-px font-mono text-[10px] text-foreground-secondary">
                            {item.kind}
                          </span>
                          <span class="text-[10.5px] text-foreground-disabled">
                            {item.tier === 'mechanical' ? '自动' : '需人工'} · 已注入 {item.injectionCount} 次
                          </span>
                        </div>
                        <p class="m-0 text-[12px] leading-5 text-foreground-emphasis">{item.text}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p class="m-0 text-[12px] leading-5 text-foreground-secondary">
                    这一层没有可注入的规则（可能所有规则都不适用于当前场景，或注入已关闭）。
                  </p>
                )}

                <p class="m-0 text-[11px] leading-4 text-foreground-disabled">
                  预览不写库、不计数，可以随便点。这里显示的就是模型下一轮会读到的原文。
                </p>
              </div>
            ),
          }}
        </Dialog>
      </TabPanelPage>
    );
  },
});
