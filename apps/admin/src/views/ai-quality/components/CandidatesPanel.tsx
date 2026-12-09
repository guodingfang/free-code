import { computed, defineComponent, onMounted, PropType, ref } from 'vue';
import { ElMessage, ElMessageBox, ElOption, ElSelect, ElSwitch, ElTag } from 'element-plus';
import Lightbulb from '~icons/lucide/lightbulb';
import Unlink from '~icons/lucide/unlink';
import RefreshCw from '~icons/lucide/refresh-cw';
import Sparkles from '~icons/lucide/sparkles';
import TriangleAlert from '~icons/lucide/triangle-alert';
import {
  generateCandidatesApi,
  getSampleStatsApi,
  listCandidatesApi,
  resetCandidateCaseApi,
  type Candidate,
  type CandidateStatus,
} from '@/api';
import { Button, TabPanelPage } from '@free-code/ui';
import EmptyState from '@/components/EmptyState';
import { ListPanel, countChipClass, countChipValueClass } from '@/components/list';
import { hasAuth } from '@/router/utils/auth';
import { cn } from '@/utils/cn';
import { CANDIDATE_STATUS_LABEL, expectEntries, hasComparableDraft, magnitudeText, typeDiffOf } from '../candidate';
import { panelFooterTipClass } from '../styles';
import CandidateReviewDialog from './CandidateReviewDialog';

const MANAGE_PERMISSION = 'ai:eval:manage';

const STATUS_OPTIONS: CandidateStatus[] = ['candidate', 'observed', 'accepted', 'rejected'];

const STATUS_TAG: Record<string, 'warning' | 'info' | 'success' | 'danger'> = {
  candidate: 'warning',
  observed: 'info',
  accepted: 'success',
  rejected: 'danger',
};

/**
 * 候选（待审队列）：从真实协作样本里派生出来的**考题**，人确认后才冻结进题库版本。
 *
 * 归**评测域**：产物是「题」，消费方是判分器 —— 和自成长挖的「规则」（注入 prompt）
 * 是两份不同的产物，虽然共用同一份原料（协作样本）。
 *
 * `embedded` = 嵌进「评测 → 题库」的弹框里，此时不渲染自己的页壳。
 */
export default defineComponent({
  name: 'AiQualityCandidatesPanel',
  props: {
    /** 父级传入的分段控件：放在标题位，避免标题与分段各占一行 */
    titleExtra: { type: Function as PropType<() => any>, default: undefined },
    /** 嵌进弹框：只渲染工具条 + 列表 + 审核弹框，不要 TabPanelPage / ListPanel 外壳 */
    embedded: { type: Boolean, default: false },
    /** 可选的目标题库版本：accept 时决定收进哪一版 */
    versions: {
      type: Array as PropType<Array<{ version: string; active: boolean; caseCount: number }>>,
      default: () => [],
    },
    activeVersion: { type: String, default: '' },
  },
  emits: ['decided'],
  setup(props, { emit }) {
    const list = ref<Candidate[]>([]);
    const total = ref(0);
    const stats = ref<Awaited<ReturnType<typeof getSampleStatsApi>>>(null);
    const loading = ref(false);
    const generating = ref(false);
    const statusFilter = ref<CandidateStatus | ''>('candidate');
    /**
     * 只要「人真的改过」的样本（后端默认口径）。
     * 但手搭页 / 无 AI 初稿的样本永远判不出「改过」，会被这一条全部滤掉 ——
     * 库里没有带初稿的样本时，必须能关掉它，否则永远生成 0 条。
     */
    const requireEdited = ref(true);

    const resetting = ref('');
    const reviewVisible = ref(false);
    const reviewTarget = ref<Candidate | null>(null);

    const canManage = computed(() => hasAuth(MANAGE_PERMISSION));

    const load = async () => {
      loading.value = true;
      try {
        const [listResult, statsResult] = await Promise.allSettled([
          listCandidatesApi(statusFilter.value),
          getSampleStatsApi(),
        ]);
        if (listResult.status === 'fulfilled') {
          list.value = listResult.value.list;
          total.value = listResult.value.total;
        } else {
          list.value = [];
          total.value = 0;
        }
        stats.value = statsResult.status === 'fulfilled' ? statsResult.value : null;
      } finally {
        loading.value = false;
      }
    };

    onMounted(load);

    const generate = async () => {
      if (generating.value) return;
      generating.value = true;
      try {
        const result = await generateCandidatesApi({ days: 30, limit: 20, requireEdited: requireEdited.value });
        if (result) {
          const skipped = [
            result.skippedDuplicate ? `重复 ${result.skippedDuplicate}` : '',
            result.skippedNoPrompt ? `无需求原文 ${result.skippedNoPrompt}` : '',
            result.skippedEval ? `评测样本 ${result.skippedEval}` : '',
            result.skippedBadPairing ? `配对不全 ${result.skippedBadPairing}` : '',
          ].filter(Boolean);
          const text = `近 ${result.windowDays} 天扫到 ${result.scanned} 条样本，新增 ${result.created} 条候选${skipped.length ? `；跳过：${skipped.join(' · ')}` : ''}`;
          if (result.created > 0) ElMessage.success(text);
          // 扫到了样本却一条没建：必须说清是哪道闸门挡的，否则人只会反复点
          else if (result.scanned > 0) ElMessage.warning(`${text}。把工具栏的「只要改动过的」关掉再试一次。`);
          else ElMessage.info(text);
        }
        await load();
      } finally {
        generating.value = false;
      }
    };

    /**
     * 解除与题库的绑定（锁死兜底）：只在「题库里那道题已经没了」时才会成功。
     * 题还在 / 查不到题库都会被后端拒（1200），按 message 分开提示 —— 不要笼统报失败。
     */
    const resetCase = async (candidate: Candidate) => {
      if (resetting.value) return;
      try {
        await ElMessageBox.confirm(
          `解除后这个页面可以重新登记为考题。\n\n如果题库里那道题还在，后端会拒绝 —— 请先去「评测 → 题库」把它删掉。`,
          '解除与题库的绑定',
          { type: 'warning', confirmButtonText: '解除', cancelButtonText: '取消' },
        );
      } catch {
        return;
      }
      resetting.value = candidate.id;
      try {
        const result = await resetCandidateCaseApi(candidate.id);
        if (!result) return;
        if (result.reset) {
          ElMessage.success(result.note || '已解除，这个页面现在可以重新登记为考题');
        } else {
          // 本来就没绑定：不是错误
          ElMessage.info(result.note || '这条候选当前没有题库绑定');
        }
        await load();
        emit('decided');
      } catch (thrown: any) {
        const message = String(thrown?.message ?? '');
        if (thrown?.code === 1200) {
          // 两种 1200：题还在 / 题库查不到。后端 message 已是完整可操作文案，别再拼一句重复的
          ElMessage.warning(message || '无法确认题库状态，请稍后重试');
        } else if (thrown?.code === 1001) {
          await load();
        }
        // 其它错误由请求层提示
      } finally {
        resetting.value = '';
      }
    };

    const openReview = (candidate: Candidate) => {
      reviewTarget.value = candidate;
      reviewVisible.value = true;
    };

    /** 采集为空时的解释：分「没接上」「全是手搭页」「被判据滤掉」三种，别让人以为是坏功能 */
    const emptyHint = computed(() => {
      const item = stats.value;
      if (!item) return '点右上「生成候选」试一次；仍为空说明最近没有可用于派生的协作样本。';
      if (item.total === 0) {
        return '一条协作样本都没有：保存 AI 结果时没带 pageId，采集链路是断的（采集是旁路，失败不会影响保存）。';
      }
      if (item.withAiDraft === 0) {
        return `有 ${item.total} 条样本，但没有一条带 AI 初稿：没有初稿就不知道「人删了什么」，只能派生出「要有 X」，派不出「不要 Y」——后者需要「AI 生成 → 人改」的成对样本。把工具栏的「只要改动过的」关掉再点「生成候选」。`;
      }
      return `有 ${item.total} 条样本（${item.withAiDraft} 条成对样本，可派生完整断言含 forbiddenTypes）。手搭页判不出「改过」，会被「只要改动过的」滤掉 —— 关掉它再点「生成候选」。`;
    });

    const renderToolbar = () => (
      <div class="flex flex-wrap items-center gap-2.5">
        <ElSelect
          modelValue={statusFilter.value}
          clearable
          placeholder="待审核"
          class="w-34!"
          onChange={(value: CandidateStatus | '') => {
            statusFilter.value = value || '';
            void load();
          }}
        >
          {STATUS_OPTIONS.map((status) => (
            <ElOption key={status} label={CANDIDATE_STATUS_LABEL[status] ?? status} value={status} />
          ))}
        </ElSelect>
        <label class="flex cursor-pointer items-center gap-1.5 text-[11px] leading-4 text-foreground-secondary">
          <ElSwitch
            modelValue={requireEdited.value}
            size="small"
            onChange={(value: string | number | boolean) => (requireEdited.value = Boolean(value))}
          />
          只要改动过的
        </label>
        <span class="flex-1" />
        {stats.value ? (
          <span class="text-[10.5px] leading-4 text-foreground-disabled">
            样本：总计 {stats.value.total} · 成对样本 {stats.value.withAiDraft} · 已收进题库{' '}
            {stats.value.status.accepted}
          </span>
        ) : null}
      </div>
    );

    const renderCard = (candidate: Candidate) => {
      const entries = expectEntries(candidate.expect, candidate.needsConfirm, candidate.expectNotes);
      const diff = typeDiffOf(candidate.aiTypes, candidate.finalTypes);
      return (
        <article
          key={candidate.id}
          class="flex flex-col gap-2 rounded-xl border border-border-light bg-background-white p-3.5 transition-colors hover:border-primary/30"
        >
          <div class="flex flex-wrap items-center gap-1.5">
            <ElTag size="small" type={STATUS_TAG[candidate.status] ?? 'info'}>
              {CANDIDATE_STATUS_LABEL[candidate.status] ?? candidate.status}
            </ElTag>
            <span class="rounded bg-background-subtle px-1.5 py-px text-[10.5px] leading-4 text-foreground-secondary">
              改动 {magnitudeText(candidate.magnitude)}
            </span>
            {candidate.needsConfirm.length ? (
              <span class="inline-flex items-center gap-1 rounded-full bg-warning/10 px-2 py-[1px] text-[10.5px] leading-4 text-warning">
                <TriangleAlert class="size-3" />
                需确认 {candidate.needsConfirm.length}
              </span>
            ) : null}
            {candidate.gaps.length ? (
              <span class="rounded-full bg-background-active px-2 py-[1px] text-[10.5px] leading-4 text-foreground-secondary">
                未派生 {candidate.gaps.length}
              </span>
            ) : null}
            <span class="flex-1" />
            <span class="text-[10.5px] text-foreground-disabled">{candidate.createdAt || '—'}</span>
          </div>

          <p class="m-0 line-clamp-2 text-[12.5px] leading-5 text-foreground-emphasis">
            {candidate.prompt || '（没有需求原文，无法成为考题）'}
          </p>

          {candidate.diffSummary ? (
            <p class="m-0 text-[11.5px] leading-4.5 text-foreground-secondary">{candidate.diffSummary}</p>
          ) : null}

          <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] leading-4 text-foreground-disabled">
            <span>断言 {entries.length} 条</span>
            {/* 没有初稿就没有「人加了」，只有「最终版有」——把前者说成后者是假信息 */}
            {hasComparableDraft(candidate.aiTypes) ? (
              <>
                {diff.removed.length ? <span class="text-warning">人删了 {diff.removed.join('、')}</span> : null}
                {diff.added.length ? <span class="text-success">人加了 {diff.added.join('、')}</span> : null}
              </>
            ) : (
              <span class="min-w-0 flex-1 truncate" title={candidate.finalTypes.join('、')}>
                最终版组件：{candidate.finalTypes.join('、') || '—'}
              </span>
            )}
            {candidate.rejectReason ? <span>拒绝原因：{candidate.rejectReason}</span> : null}
          </div>

          {candidate.status === 'candidate' ? (
            <div class="flex flex-wrap items-center gap-2">
              <Button type="primary" class="h-7! px-2.5! text-[11.5px]!" onClick={() => openReview(candidate)}>
                <Lightbulb class="size-3" />
                审核 / 收进题库
              </Button>
            </div>
          ) : null}

          {/* 已进题库的行：题被删掉但绑定没解时才需要这一手（兜底，不是常规操作） */}
          {candidate.status === 'accepted' ? (
            <div class="flex flex-wrap items-center gap-2">
              <span class="text-[10.5px] leading-4 text-foreground-disabled">
                {candidate.caseId ? `已收进题库：${candidate.caseId}` : '已收进题库'}
              </span>
              <Button
                class="h-7! px-2.5! text-[11.5px]!"
                disabled={resetting.value === candidate.id}
                title="题库里那道题已被删掉、但绑定没解时用；题还在时会被拒绝"
                onClick={() => void resetCase(candidate)}
              >
                <Unlink class="size-3" />
                解除绑定
              </Button>
            </div>
          ) : null}
        </article>
      );
    };

    const renderList = () => (
      <>
        <div class="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-5 py-3 editor-thin-scroll">
          {list.value.length ? (
            list.value.map((candidate) => renderCard(candidate))
          ) : loading.value ? null : (
            <div class="flex items-center justify-center rounded-xl border border-dashed border-border-light py-12">
              <EmptyState
                description={statusFilter.value === 'candidate' ? '没有待审核的候选' : '没有该状态的候选'}
                hint={emptyHint.value}
              />
            </div>
          )}
        </div>

        <div class={panelFooterTipClass}>
          <span>候选来自「AI 初稿 vs 人改完的最终版」，只有保存时带了 pageId 的样本才采得到。</span>
          <span>「需确认」是数量类断言：观测到不等于要求，收进题库前必须人看。</span>
        </div>
      </>
    );

    const renderReview = () => (
      <CandidateReviewDialog
        modelValue={reviewVisible.value}
        candidate={reviewTarget.value}
        versions={props.versions}
        activeVersion={props.activeVersion}
        onUpdate:modelValue={(value: boolean) => (reviewVisible.value = value)}
        onAccepted={() => {
          void load();
          emit('decided');
        }}
        onRejected={() => {
          void load();
          emit('decided');
        }}
        onNeedCaseSet={() => {
          reviewVisible.value = false;
          ElMessageBox.alert('当前没有生效的题库版本，收进去会没有落点。先在题库页建一版并设为生效。', '先建题库版本', {
            confirmButtonText: '知道了',
          }).catch(() => undefined);
        }}
      />
    );

    return () => {
      if (props.embedded) {
        return (
          <div class="flex h-full min-h-0 flex-col">
            <div class="shrink-0 border-b border-border-light px-5 py-2.5">{renderToolbar()}</div>
            {renderList()}
            {renderReview()}
          </div>
        );
      }

      return (
        <TabPanelPage>
          <ListPanel
            title="候选"
            description="从真实协作样本派生考题：AI 初稿与人改完的最终版差在哪，能不能变成一道题"
            icon={Sparkles}
          >
            {{
              titleExtra: () => props.titleExtra?.(),
              badge: () => (
                <span class={countChipClass}>
                  待审核 <span class={countChipValueClass}>{stats.value?.status.candidate ?? total.value}</span>
                  {stats.value && stats.value.total > 0 ? ` · 样本 ${stats.value.total}` : ''}
                </span>
              ),
              actions: () => (
                <>
                  {canManage.value ? (
                    <Button disabled={generating.value || loading.value} onClick={() => void generate()}>
                      <Sparkles class={cn('size-3.5', generating.value && 'animate-pulse')} />
                      生成候选
                    </Button>
                  ) : null}
                  <Button disabled={loading.value} onClick={load}>
                    <RefreshCw class={cn('size-3.5', loading.value && 'animate-spin')} />
                    刷新
                  </Button>
                </>
              ),
              toolbar: renderToolbar,
              default: renderList,
            }}
          </ListPanel>
          {renderReview()}
        </TabPanelPage>
      );
    };
  },
});
