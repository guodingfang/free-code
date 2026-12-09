import { computed, defineComponent, onBeforeUnmount, onMounted, PropType, ref, watch } from 'vue';
import { ElMessage, ElMessageBox, ElTag } from 'element-plus';
import CircleAlert from '~icons/lucide/circle-alert';
import Play from '~icons/lucide/play';
import RefreshCw from '~icons/lucide/refresh-cw';
import Square from '~icons/lucide/square';
import { Button } from '@free-code/ui';
import { stageTextCoversCase, taskStageLabel } from '../taskLabel';
import {
  cancelEvalTaskApi,
  getEvalCostEstimateApi,
  getEvalTaskApi,
  listEvalTasksApi,
  startEvalRunApi,
  type EvalCostEstimate,
  type EvalRunMode,
  type EvalTask,
} from '@/api';
import { hasAuth } from '@/router/utils/auth';
import { cn } from '@/utils/cn';

/** 跑评测需要单独权限：能跑回归 ≠ 能改判据 */
const RUN_PERMISSION = 'ai:eval:run';

const POLL_RUNNING_MS = 5000;
/** 没有 runner 领取时降到 15 秒，减少无意义请求 */
const POLL_QUEUED_MS = 15000;

const isTerminal = (task: EvalTask | null) =>
  task != null && (task.status === 'succeeded' || task.status === 'failed' || task.status === 'cancelled');

/**
 * 「跑评测」面板：从「复制命令」变成「点一下」。
 *
 * 三个必须讲清的点（用户最容易误判成 bug）：
 * 1. `queued` 且 `runnerOnline=false` → **还没有 runner 领取任务**，不是「点了没反应」；
 * 2. 重复提交返回 `reused=true` → 已在运行中，不是错误；
 * 3. 取消后 runner 要几十秒才发现 → 显示「正在停止」，不显示「已停止」。
 */
export default defineComponent({
  name: 'AiQualityRunEvalPanel',
  props: {
    /** 评测完成后由父级刷新结果 */
    onFinished: { type: Function as PropType<() => void>, default: undefined },
  },
  setup(props) {
    const task = ref<EvalTask | null>(null);
    const recentTasks = ref<EvalTask[]>([]);
    const estimating = ref(false);
    const starting = ref(false);
    const cancelling = ref(false);
    /** 是否已有 full 模式成功过；没有就把 full 置灰 */
    const fullSupported = ref(false);

    const canRun = computed(() => hasAuth(RUN_PERMISSION));

    const running = computed(() => task.value != null && !isTerminal(task.value));

    /**
     * 任务在跑但 runner 心跳已断 —— 这种任务可能永远不结束。
     *
     * 因为它禁用按钮会让按钮永久点不动（用户以为页面坏了）。
     * 让它可点，由后端返回 1200 决定是否真的允许发起。
     */
    const runnerLost = computed(
      () => running.value && task.value?.status === 'running' && task.value.runnerOnline === false,
    );

    /** 只在「确实有 runner 在跑」时禁用发起；心跳断了仍可尝试 */
    const blockedByRunning = computed(() => running.value && !runnerLost.value);
    const waitingRunner = computed(() => task.value?.status === 'queued' && task.value.runnerOnline === false);

    let timer: ReturnType<typeof setTimeout> | null = null;
    const stopPolling = () => {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    };

    const poll = async () => {
      const current = task.value;
      if (!current || isTerminal(current)) return;
      try {
        const next = await getEvalTaskApi(current.taskId);
        if (next) {
          task.value = next;
          if (isTerminal(next)) {
            stopPolling();
            if (next.status === 'succeeded') {
              ElMessage.success(`评测完成：${next.runId || next.taskId}`);
              props.onFinished?.();
            }
            void loadRecent();
            return;
          }
        }
      } catch {
        // 单次轮询失败不终止：下一轮继续
      }
      timer = setTimeout(poll, task.value?.status === 'queued' ? POLL_QUEUED_MS : POLL_RUNNING_MS);
    };

    const startPolling = () => {
      stopPolling();
      timer = setTimeout(poll, POLL_RUNNING_MS);
    };

    const loadRecent = async () => {
      try {
        const list = await listEvalTasksApi(5);
        recentTasks.value = list;
        // full 模式在 runner 跑成功过一次之前不可用（需要那台机器有 Chrome）
        fullSupported.value = list.some((item) => item.mode === 'full' && item.status === 'succeeded');
        // 有运行中的任务时接管进度条
        const active = list.find((item) => item.status === 'queued' || item.status === 'running');
        if (active && (!task.value || task.value.taskId !== active.taskId)) {
          task.value = active;
          startPolling();
        }
      } catch {
        // 最近任务取不到不影响发起
      }
    };

    /**
     * 上一次预估的「不能发起」原因（空题库 / 规模未知）。
     * 按钮直接按它置灰：点了才弹提示等于让人白点一次。
     */
    const blockedHint = ref('');

    const refreshBlockedHint = async () => {
      const estimate = await getEvalCostEstimateApi({ repeat: 1, mode: 'struct' }).catch(() => null);
      blockedHint.value = estimate?.empty
        ? estimate.emptyReason || '生效题库里没有可跑的题'
        : estimate?.unknown
          ? estimate.unknownReason || '读不到生效题库的可跑题数'
          : '';
    };

    const confirmAndStart = async (mode: EvalRunMode) => {
      if (starting.value || running.value) return;
      estimating.value = true;
      let estimate: EvalCostEstimate | null;
      try {
        // 带上 mode：full 模式 needsBrowser 为 true，成本预告口径也不同
        estimate = await getEvalCostEstimateApi({ repeat: 1, mode });
      } catch {
        // 成本预告失败就不发起：宁可让人重试，也不要在不知道花多少 token 的情况下开跑
        estimate = null;
      } finally {
        estimating.value = false;
      }
      if (!estimate) return;

      /**
       * 空题库 / 规模未知：**都拦住**。
       *
       * `unknown` 的成因是后端读不到题库规模，而执行器同样要读题库 —— 放行只会让人先看到
       * 「无法预估」、点确认、再吃一个 1200。所以在预估阶段就把原因给出来（文案由后端给）。
       */
      const blockedReason = estimate.empty
        ? estimate.emptyReason || '生效题库里没有可跑的题：先建题库并加题（评测 → 题库），再开始评测。'
        : estimate.unknown
          ? estimate.unknownReason || '读不到生效题库的可跑题数，无法启动评测，请稍后重试。'
          : '';
      if (blockedReason) {
        ElMessage.warning(blockedReason);
        return;
      }

      /**
       * 数字可信才走到这里。仍要判 null：`null > 30` 得 false，看着正常但语义是错的。
       */
      const costLine = `将生成 ${estimate.generations ?? '—'} 次页面，约 ${estimate.minutes ?? '—'} 分钟、约 ${
        estimate.tokens == null ? '—' : Math.round(estimate.tokens / 1000)
      } 千 tokens（±50%）。`;
      // needsBrowser 与 note 都由后端给，不自己按 mode 猜文案
      const modeLine = estimate.note
        ? `${estimate.note}。`
        : estimate.needsBrowser
          ? '浏览器烟测需要 runner 所在机器有 Chrome。'
          : '结构模式不需要浏览器。';
      try {
        await ElMessageBox.confirm(
          `${costLine}${modeLine}\n期间不能重复发起（同一时刻只允许一个评测任务）。`,
          '开始评测',
          {
            type: 'warning',
            confirmButtonText: '开始评测',
            cancelButtonText: '取消',
          },
        );
      } catch {
        return;
      }
      starting.value = true;
      try {
        const result = await startEvalRunApi({ mode, caseIds: [], repeat: 1 });
        if (result.task) {
          task.value = result.task;
          // 幂等命中不算错误：提示已在运行中即可
          if (result.reused) ElMessage.info('已有相同参数的评测任务在跑，已切到该任务的进度');
          startPolling();
        }
        await loadRecent();
      } catch (error: any) {
        // 1200 = 已有运行中任务 / 空题库被拒；错误提示已由请求层统一弹出，这里只补一次列表刷新
        if (error?.code === 1200) await loadRecent();
      } finally {
        starting.value = false;
      }
    };

    const cancel = async () => {
      const current = task.value;
      if (!current || cancelling.value) return;
      try {
        await ElMessageBox.confirm('取消后 runner 可能需要几十秒才真正停下。', '取消评测', {
          type: 'warning',
          confirmButtonText: '取消任务',
          cancelButtonText: '继续等待',
        });
      } catch {
        return;
      }
      cancelling.value = true;
      try {
        await cancelEvalTaskApi(current.taskId);
        // 文案是「已请求取消，正在停止」：runner 下一次心跳才会发现
        ElMessage.info('已请求取消，正在停止');
      } finally {
        cancelling.value = false;
      }
    };

    const stageLabel = computed(() => taskStageLabel(task.value));

    const statusTag = computed(() => {
      const status = task.value?.status;
      if (status === 'succeeded') return { type: 'success' as const, text: '已完成' };
      if (status === 'failed') return { type: 'danger' as const, text: '失败' };
      if (status === 'cancelled') return { type: 'info' as const, text: '已取消' };
      if (status === 'running') return { type: 'primary' as const, text: '运行中' };
      return { type: 'warning' as const, text: '排队中' };
    });

    const lastTaskLabel = computed(() => {
      const last = recentTasks.value.find((item) => isTerminal(item));
      if (!last) return '';
      const when = last.finishedAt || last.createdAt || '';
      return `上次跑于 ${when || '—'} · ${last.done}/${last.total} · ${last.status}`;
    });

    // 运行中的任务被外部关掉后不要把定时器留在后台
    watch(running, (value) => {
      if (!value) stopPolling();
    });

    return () => (
      <section class="flex shrink-0 flex-col gap-1.5 border-b border-border-light px-5 py-2">
        {/* 一行放完：标题 + 操作 + 进度 + 状态。不铺满整宽的进度条，它不该抢视觉重心 */}
        <div class="flex flex-wrap items-center gap-2">
          <span class="shrink-0 text-[12px] font-semibold leading-4 text-foreground-emphasis">跑评测</span>

          {canRun.value ? (
            <>
              <Button
                type="primary"
                class="h-7! px-2.5! text-[11.5px]!"
                disabled={starting.value || estimating.value || blockedByRunning.value || Boolean(blockedHint.value)}
                title={blockedHint.value || undefined}
                onClick={() => void confirmAndStart('struct')}
              >
                <Play class="size-3" />
                开始评测
              </Button>
              <Button
                class="h-7! px-2.5! text-[11.5px]!"
                disabled={
                  starting.value ||
                  estimating.value ||
                  blockedByRunning.value ||
                  !fullSupported.value ||
                  Boolean(blockedHint.value)
                }
                title={
                  blockedHint.value ||
                  (fullSupported.value
                    ? '含浏览器烟测（需要 runner 机器有 Chrome）'
                    : '还没有 runner 跑成功过 full 模式，暂不可用')
                }
                onClick={() => void confirmAndStart('full')}
              >
                含浏览器烟测
              </Button>
            </>
          ) : (
            <span class="text-[11px] leading-4 text-foreground-disabled">无 ai:eval:run 权限</span>
          )}

          {/* 运行中：进度做成内联小条 + 数字，高度不变 */}
          {task.value ? (
            <>
              <ElTag size="small" type={statusTag.value.type}>
                {statusTag.value.text}
              </ElTag>
              <span class="inline-flex items-center gap-2 text-[11px] leading-4 text-foreground-secondary">
                <span class="tabular-nums">
                  {task.value.done}/{task.value.total}
                </span>
                {/* stageText 往往已含用例 id（「渲染 P2-G07」），重复画会出现两遍同一个 id */}
                {task.value.currentCase && !stageTextCoversCase(stageLabel.value, task.value.currentCase) ? (
                  <span class="rounded bg-background-active px-1.5 py-px font-mono text-[10px]">
                    {task.value.currentCase}
                  </span>
                ) : null}
                {stageLabel.value ? <span class="text-foreground-disabled">{stageLabel.value}</span> : null}
                <span class="h-1.5 w-28 overflow-hidden rounded-full bg-background-active">
                  <span
                    class={cn(
                      'block h-full rounded-full transition-[width] duration-300',
                      task.value.status === 'failed' ? 'bg-danger' : 'bg-primary',
                    )}
                    style={{ width: `${Math.min(Math.max(task.value.progress, 2), 100)}%` }}
                  />
                </span>
                <span class="w-7 text-right tabular-nums text-foreground-disabled">{task.value.progress}%</span>
                {/* 失败原因跟在进度后面：单独占一行会把整条工具栏撑高 */}
                {task.value.error ? (
                  <span class="max-w-[360px] truncate text-danger" title={task.value.error}>
                    {task.value.error}
                  </span>
                ) : null}
              </span>
              {running.value ? (
                <Button class="h-7! px-2.5! text-[11.5px]!" disabled={cancelling.value} onClick={() => void cancel()}>
                  <Square class="size-3" />
                  取消
                </Button>
              ) : null}
            </>
          ) : null}

          <span class="flex-1" />
          {lastTaskLabel.value ? (
            <span class="text-[10.5px] leading-4 text-foreground-disabled">{lastTaskLabel.value}</span>
          ) : null}
          <button
            type="button"
            class="inline-flex shrink-0 cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-[11px] text-primary"
            onClick={() => {
              void loadRecent();
              void refreshBlockedHint();
            }}
          >
            <RefreshCw class={cn('size-3', running.value && 'animate-spin')} />
            刷新
          </button>
        </div>

        {/* 只在需要解释时占一行；正常运行时不出提示 */}
        {blockedHint.value && !running.value ? (
          <p class="m-0 flex items-start gap-1.5 text-[10.5px] leading-4 text-warning">
            <CircleAlert class="mt-0.5 size-3 shrink-0" />
            {blockedHint.value}
          </p>
        ) : null}

        {waitingRunner.value ? (
          <p class="m-0 flex items-start gap-1.5 text-[10.5px] leading-4 text-warning">
            <CircleAlert class="mt-0.5 size-3 shrink-0" />
            还没有 runner 领取任务。评测需要常驻 runner 进程（不是前端服务），请联系运维确认在线。
          </p>
        ) : runnerLost.value ? (
          <p class="m-0 flex items-start gap-1.5 text-[10.5px] leading-4 text-warning">
            <CircleAlert class="mt-0.5 size-3 shrink-0" />
            runner 心跳已断，这个任务可能永不会结束。先「取消」再重新发起；若仍被拒绝，说明还有别的任务在跑。
          </p>
        ) : null}
      </section>
    );
  },
});
