/**
 * Agent **单轮**运行的状态机：SSE 订阅、取消、断线对账、历史运行轮询。
 * 多会话并发由 `useAgentRuns` 按会话各持一个实例；这里不碰 Vue 生命周期，
 * 销毁交给持有方（`dispose()`），否则「一个会话跑完」会误伤其它会话。
 * 落库与发布不走这里：Agent 只负责生成草稿，写页面一律走「应用到画布」+ 编辑器顶栏保存。
 */

import { computed, ref, watch } from 'vue';
import { getAccessToken } from '@free-code/utils';
import type { AgentRun, AgentRunMode, AgentRunStatus, AgentStep, AgentStreamEvent } from '@free-code/ai/agent';
import {
  AiStreamApiError,
  agentConcurrencyMessage,
  agentErrorMessage,
  isAgentConcurrencyError,
  streamAgentRunEvents,
} from '@free-code/ai/agent';
import { cancelAgentRunApi, getAgentRunApi } from '@/api/modules/agent';

export type AgentPhase = 'idle' | 'running' | 'succeeded' | 'failed' | 'cancelled';

export type AgentTaskMode = 'create' | 'update';

/** 历史里 running 的 Run 没有实时连接，只能轮询；间隔与知识库任务页保持一致 */
const POLL_INTERVAL_MS = 5000;
/**
 * 轮询上限（保险）。后端现在会在断流 / 崩溃时把 Run 收尾成终态，
 * 但读取侧仍要防「状态没被推进」的老数据：到点停轮询并给手动刷新。
 */
const MAX_POLL_MS = 5 * 60 * 1000;

export interface AgentStartOptions {
  goal: string;
  /** 当前打开的页面；只在 taskMode=update 时作为上下文提交 */
  currentPageId?: string;
  taskMode: AgentTaskMode;
  /** 多轮会话 id；空值 = 单轮运行（后端不保留上下文） */
  conversationId?: string;
  /**
   * 当前画布快照，作为 modify 模式的改动基线。
   * **只在会话首轮传**：后续轮次若再传，会把上一轮已生成的结构覆盖掉。
   */
  pageSchema?: unknown;
  /** 参考图 id（最多 4 个）；空数组不传，保持与接入前一致 */
  imageIds?: string[];
}

export interface AgentRunSessionOptions {
  /** 到达终态（succeeded / failed / cancelled）时回调，用于补回复气泡、刷新会话列表 */
  onSettled?: (phase: AgentPhase) => void;
  /** 参考图失效（后端 1100 被包成 1200）：让面板清掉缩略图并提示重传 */
  onImagesExpired?: () => void;
}

export type AgentRunSession = ReturnType<typeof createAgentRunSession>;

export function createAgentRunSession(options: AgentRunSessionOptions = {}) {
  const phase = ref<AgentPhase>('idle');
  const loading = ref(false);
  const goal = ref('');
  const taskMode = ref<AgentTaskMode>('create');
  /** 点「开始」时捕获的页面 id：只作为本次运行的上下文，不随后续画布状态变化 */
  const startedPageId = ref<string | null>(null);
  const steps = ref<AgentStep[]>([]);
  const run = ref<AgentRun | null>(null);
  const errorMessage = ref('');
  const activeRunId = ref('');
  /** 本地 SSE 是否在跑。与 `isRunning`（Run 状态）是两回事：历史 Run 可能停在 running 只能轮询 */
  const streaming = ref(false);
  /** 是否正在轮询历史 Run */
  const polling = ref(false);
  /** 轮询被动停止的原因：超时 / Run 已过期；空串表示没停 */
  const pollStoppedReason = ref<'' | 'timeout' | 'expired'>('');
  let controller: AbortController | null = null;
  let pollTimer: ReturnType<typeof setInterval> | null = null;
  let pollStartedAt = 0;

  const isRunning = computed(() => phase.value === 'running');
  /** 只有本地 SSE 能取消：历史 Run 的 cancel 接口会 409 */
  const canCancel = computed(() => streaming.value && !!activeRunId.value);

  function stopPolling() {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = null;
    polling.value = false;
  }

  function abortStream() {
    controller?.abort();
    controller = null;
  }

  function reset() {
    abortStream();
    streaming.value = false;
    stopPolling();
    pollStoppedReason.value = '';
    phase.value = 'idle';
    steps.value = [];
    run.value = null;
    errorMessage.value = '';
    activeRunId.value = '';
    startedPageId.value = null;
    loading.value = false;
  }

  function applyRun(next: AgentRun) {
    run.value = next;
    activeRunId.value = next.id;
    // 轮询结果可能没有步骤（列表接口不返回），空数组不要覆盖已经展示过的步骤
    if (next.steps.length) steps.value = next.steps;
    phase.value = next.status === 'running' ? 'running' : next.status;
    // 失败原文在 Run 记录上：打开历史失败 Run / 对账拿到 failed 时没有流事件，必须在这里补
    if (next.status === 'failed' && !errorMessage.value) {
      errorMessage.value = agentErrorMessage(undefined, next.error);
    }
  }

  /** 同一 index 的步骤只保留一条：断线重连 / 重复事件不会刷出两行 */
  function upsertStep(step: AgentStep) {
    const rest = steps.value.filter((item) => item.index !== step.index);
    steps.value = [...rest, step].sort((first, second) => first.index - second.index);
  }

  /**
   * 取回完整 Run。`run.completed` / `run.failed` 只下发 `{ id, status }` 片段，
   * steps 与 result.artifacts 必须再查一次详情，否则结果卡片是空的、也应用不到画布。
   */
  async function hydrateRun(runId: string): Promise<AgentRun | null> {
    try {
      return await getAgentRunApi(runId);
    } catch {
      return null;
    }
  }

  async function applyEvent(event: AgentStreamEvent) {
    switch (event.type) {
      case 'started':
        activeRunId.value = event.data.runId;
        break;
      case 'step':
        upsertStep(event.data);
        break;
      case 'completed': {
        const runId = event.data.id;
        activeRunId.value = runId;
        // 新版 run.completed 直接下发完整 Run（含 steps / result.artifacts），能省一次详情请求
        if (event.data.steps.length || event.data.result) {
          applyRun(event.data);
          if (phase.value === 'succeeded') errorMessage.value = '';
          break;
        }
        // 旧版只回 { id, status }：必须补详情，否则结果卡片是空的、也应用不到画布
        const full = await hydrateRun(runId);
        if (full) {
          applyRun(full);
          return;
        }
        // 详情取不到：至少把状态落对，步骤保留在本地，别显示成「还在跑」
        applyRun(event.data);
        if (phase.value === 'running') phase.value = 'succeeded';
        errorMessage.value = '运行已完成，但结果详情加载失败，请稍后从会话重新打开';
        break;
      }
      case 'failed': {
        if (event.data.runId) activeRunId.value = event.data.runId;
        /**
         * `run.failed` 已带完整 Run（含 steps），直接用它渲染失败前的步骤。
         * 只有片段（连 steps 都没有）才补详情；详情拿不到时保留本地收到的步骤，不把面板清空。
         */
        const carried = event.data.run;
        if (carried?.steps.length) run.value = carried;
        const full = carried?.steps.length || !event.data.runId ? null : await hydrateRun(event.data.runId);
        if (full) run.value = full;
        phase.value = 'failed';
        // 信封给了 code 但没给 message 时按码表兜底；Run 自身的 error 字段也算后端原文
        const failureText = agentErrorMessage(event.data.code, event.data.message || full?.error || carried?.error);
        if (/1100/.test(failureText) || failureText.includes('过期')) {
          errorMessage.value = '参考图已失效（图片只保留 7 天），请重新上传后再试';
          options.onImagesExpired?.();
          break;
        }
        errorMessage.value = failureText;
        break;
      }
    }
  }

  /** 流断开但后台可能已经跑完：先对账，避免「其实成功了却显示失败」 */
  async function reconcile(runId: string): Promise<boolean> {
    try {
      const next = await getAgentRunApi(runId);
      if (next && next.status !== 'running') {
        applyRun(next);
        return true;
      }
    } catch {
      // 对账失败就按流错误处理，保留已收到的步骤
    }
    return false;
  }

  async function handleStreamError(error: unknown) {
    const streamError = error instanceof AiStreamApiError ? error : null;
    if (streamError?.stage === 'aborted') {
      phase.value = 'cancelled';
      return;
    }
    if (activeRunId.value && (await reconcile(activeRunId.value))) return;
    phase.value = 'failed';
    // 并发超限（429）：后端还没创建 Run，给「几个在跑 + 怎么释放」的可操作提示，
    // 不能落成「规划或生成失败」——那会让人以为是自己的描述有问题
    if (isAgentConcurrencyError(streamError)) {
      errorMessage.value = agentConcurrencyMessage();
      return;
    }
    const raw = streamError?.message || (error instanceof Error ? error.message : '');
    // Agent 把下游的 1100 统一包成 1200，真实码只在 message 前缀里（`1100: 图片不存在或已过期…`）
    if (/1100/.test(raw) || raw.includes('过期')) {
      errorMessage.value = '参考图已失效（图片只保留 7 天），请重新上传后再试';
      options.onImagesExpired?.();
      return;
    }
    errorMessage.value = raw || 'Agent 运行失败';
  }

  async function start(options: AgentStartOptions) {
    // 只挡本地流：正在轮询的历史 Run 不该阻止用户发起新的一轮
    if (streaming.value) return;
    stopPolling();
    pollStoppedReason.value = '';
    const text = options.goal.trim();
    errorMessage.value = '';
    if (!text) {
      errorMessage.value = '请先描述要完成的目标';
      return;
    }
    stopPolling();
    goal.value = text;
    taskMode.value = options.taskMode;
    startedPageId.value = options.taskMode === 'update' ? options.currentPageId || null : null;
    // 选了「修改当前页」却没有页面 id：降级为新建，提示由 UI 的禁用态兜住
    if (options.taskMode === 'update' && !startedPageId.value) {
      taskMode.value = 'create';
    }

    steps.value = [];
    run.value = null;
    activeRunId.value = '';
    phase.value = 'running';
    streaming.value = true;
    const currentController = new AbortController();
    controller = currentController;

    try {
      /**
       * mode 是**严格枚举**（传空串或其它值直接 422 + 1001），只能给 auto/create/modify 或不传。
       * - 有页面上下文 → `modify`：用户明确选的是「基于当前页」。
       * - 没有页面上下文 → `auto`：故意不强制 `create`。`create` 会**一定**走整页生成，
       *   而「指标口径是什么」这类纯查询目标会被白白生成 200 秒；`auto` 让后端按动词判，
       *   生成类表述（含「我想看营收情况」）仍会走 generate_page。
       */
      const mode: AgentRunMode = startedPageId.value ? 'modify' : 'auto';
      for await (const event of streamAgentRunEvents(
        {
          goal: text,
          ...(startedPageId.value ? { pageId: startedPageId.value } : {}),
          ...(options.conversationId ? { conversationId: options.conversationId } : {}),
          // 首轮画布快照：后端按「上一轮结果 > 请求快照 > 读 pageId」的优先级取基线
          ...(startedPageId.value && options.pageSchema ? { pageSchema: options.pageSchema } : {}),
          ...(options.imageIds?.length ? { imageIds: options.imageIds } : {}),
          mode,
        },
        {
          accessToken: getAccessToken() || '',
          apiBaseURL: import.meta.env.VITE_BASE_URL || '/api',
          signal: currentController.signal,
        },
      )) {
        // applyEvent 在终态事件里会补一次详情请求：必须等它落定，否则下面的
        // 「没拿到终态」判断会把一次成功运行误判成失败
        await applyEvent(event);
      }
      // 生成器正常结束但没给终态事件属于协议异常，按中断处理更诚实
      if (phase.value === 'running') {
        phase.value = 'failed';
        errorMessage.value = 'Agent 未返回最终状态，请到历史记录查看结果';
      }
    } catch (error) {
      await handleStreamError(error);
    } finally {
      // 只有还是自己这一轮才清空：取消后立刻重新开始时，旧循环不能把新控制器抹掉
      if (controller === currentController) {
        controller = null;
        streaming.value = false;
      }
    }
  }

  async function cancel() {
    const runId = activeRunId.value;
    stopPolling();
    let alreadyEnded = false;
    if (runId) {
      try {
        await cancelAgentRunApi(runId);
      } catch {
        // 409 = 任务已结束（可能已成功或失败），需要按真实终态展示，不能一律当成「已取消」
        alreadyEnded = true;
      }
    }
    abortStream();
    streaming.value = false;
    if (phase.value === 'running') phase.value = 'cancelled';
    // 静默对账：取消动作不该再闪一次「加载中」，只把真实终态换上去
    if (alreadyEnded && runId) await refreshRun({ silent: true });
  }

  /**
   * 轮询历史 Run。有上限：后端 Run 可能因流被中断长期停在 running，
   * 无限轮询会让面板永远「执行中」、也挡不住用户切会话。
   */
  function startPolling(runId: string) {
    stopPolling();
    polling.value = true;
    pollStoppedReason.value = '';
    pollStartedAt = Date.now();
    pollTimer = setInterval(() => {
      void (async () => {
        if (Date.now() - pollStartedAt > MAX_POLL_MS) {
          stopPolling();
          pollStoppedReason.value = 'timeout';
          return;
        }
        try {
          const next = await getAgentRunApi(runId);
          if (!next) {
            // Run 过期（Redis TTL）或越权：继续轮询只会一直 404
            stopPolling();
            pollStoppedReason.value = 'expired';
            errorMessage.value = agentErrorMessage(404);
            return;
          }
          applyRun(next);
          if (next.status !== 'running') stopPolling();
        } catch {
          stopPolling();
        }
      })();
    }, POLL_INTERVAL_MS);
  }

  /** 手动刷新当前 Run：轮询停了（超时 / 过期）之后用它重新同步一次 */
  async function refreshRun(options: { silent?: boolean } = {}) {
    const runId = activeRunId.value;
    if (!runId || streaming.value) return;
    if (!options.silent) loading.value = true;
    try {
      const next = await getAgentRunApi(runId);
      if (!next) {
        pollStoppedReason.value = 'expired';
        errorMessage.value = agentErrorMessage(404);
        return;
      }
      applyRun(next);
      if (next.status === 'running') startPolling(next.id);
      else pollStoppedReason.value = '';
    } catch {
      // 传输层错误由拦截器提示，保留当前展示
    } finally {
      loading.value = false;
    }
  }

  /**
   * 打开历史 Run：先断本地流（不发 cancel，后台继续跑），再取详情；running 时轮询。
   * 不因为「当前 phase 是 running」就拒绝——那个 running 很可能只是上一个被轮询的历史 Run，
   * 拦下来会让用户在会话之间点不动。
   */
  async function openRun(runId: string, expectedStatus?: AgentRunStatus) {
    if (streaming.value) return;
    abortStream();
    stopPolling();
    pollStoppedReason.value = '';
    loading.value = true;
    errorMessage.value = '';
    steps.value = [];
    run.value = null;
    phase.value = 'idle';
    activeRunId.value = runId;
    // 历史 Run 的页面上下文只认后端回传的 page_id，不能沿用上一轮点「开始」时捕获的 id
    startedPageId.value = null;
    try {
      const next = await getAgentRunApi(runId);
      if (!next) {
        phase.value = 'failed';
        errorMessage.value = agentErrorMessage(404);
        return;
      }
      applyRun(next);
      // 详情已给出终态时不再轮询；expectedStatus 只是预判，仍以 GET 结果为准
      if (next.status === 'running' && expectedStatus !== undefined && expectedStatus !== 'running') {
        pollStoppedReason.value = 'expired';
      } else if (next.status === 'running') {
        startPolling(next.id);
      }
    } catch {
      phase.value = 'failed';
      errorMessage.value = '运行详情加载失败';
    } finally {
      loading.value = false;
    }
  }

  // 终态通知：面板按会话记账（补气泡 / 提示），与实例本身是否还被渲染无关
  watch(phase, (next) => {
    if (next === 'succeeded' || next === 'failed' || next === 'cancelled') options.onSettled?.(next);
  });

  function dispose() {
    abortStream();
    stopPolling();
  }

  return {
    phase,
    loading,
    isRunning,
    goal,
    taskMode,
    steps,
    run,
    errorMessage,
    activeRunId,
    streaming,
    polling,
    pollStoppedReason,
    canCancel,
    refreshRun,
    start,
    cancel,
    openRun,
    reset,
    dispose,
  };
}
