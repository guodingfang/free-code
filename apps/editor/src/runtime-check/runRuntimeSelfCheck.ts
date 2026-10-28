import { nextTick } from 'vue';
import type { App } from 'vue';
import type { Action, ApiDefinition, RuntimeSelfCheckProbeAction } from '@free-code/types';
import type {
  RuntimeSelfCheckEventTarget,
  RuntimeSelfCheckReport,
  RuntimeSelfCheckRunOptions,
} from '@free-code/page-inspector';
import {
  buildRuntimeSelfCheckReport,
  DEFAULT_RUNTIME_SELF_CHECK_OPTIONS,
  isWriteAction,
  selectRuntimeSelfCheckApiIds,
  selectRuntimeSelfCheckEvents,
} from '@free-code/page-inspector';
import { runActions } from '@free-code/components';
import type { EventContext } from '@free-code/components';
import {
  buildExpressionContext,
  resolveActiveEnv,
  useDataStore,
  useEditorStore,
  usePageStore,
  useVariableStore,
} from '@free-code/store';
import { createRuntimeErrorCollector } from './errorCollector';

/** 自检最长等待时间：超过就按「部分完成」出报告，不无限挂住编辑器 */
const RUNTIME_SELF_CHECK_TIMEOUT_MS = 20_000;
/** 全部数据源结束后再观察这么久，等数据驱动的二次渲染 / 变量写入落定 */
const RUNTIME_SELF_CHECK_SETTLE_MS = 1_200;
const RUNTIME_SELF_CHECK_POLL_MS = 100;
/** 事件演练的总预算（所有事件合计），避免一长串动作把编辑器锁住太久 */
const RUNTIME_SELF_CHECK_EVENT_BUDGET_MS = 20_000;
/** 单条事件动作触发的接口最长等待 */
const RUNTIME_SELF_CHECK_ACTION_WAIT_MS = 10_000;
/** 动作触发的接口结束后再观察这么久才继续下一条动作（让写入 / 重渲染落定） */
const RUNTIME_SELF_CHECK_ACTION_SETTLE_MS = 300;

/** 本次自检的口径在纯规则包里定义（运行页签的开关直接把值传进来） */
export type { RuntimeSelfCheckRunOptions };

interface SettleResult {
  timedOut: boolean;
}

/**
 * 等待自动加载队列跑完。
 *
 * 判定口径：重放列表里的每个 apiId 都有状态且不再是 loading，再静默 SETTLE_MS。
 * 某个数据源如果始终没被触发（例如挂载型组件没渲染出来），也会在超时后给出报告，
 * 由构建层把它标成「未完成」，而不是让自检一直卡着。
 */
async function waitForAutoLoadSettle(
  dataStore: ReturnType<typeof useDataStore>,
  apiIds: string[],
  onProgress: (finished: number, total: number) => void,
): Promise<SettleResult> {
  if (!apiIds.length) return { timedOut: false };

  const deadline = Date.now() + RUNTIME_SELF_CHECK_TIMEOUT_MS;
  let lastSignature = '';
  let lastChangeAt = Date.now();

  for (;;) {
    await nextTick();
    const signature = apiIds
      .map((apiId) => {
        const state = dataStore.states[apiId];
        return `${apiId}:${state ? (state.loading ? 'loading' : 'settled') : 'missing'}`;
      })
      .join('|');
    if (signature !== lastSignature) {
      lastSignature = signature;
      lastChangeAt = Date.now();
    }

    const finished = apiIds.filter((apiId) => {
      const state = dataStore.states[apiId];
      return Boolean(state) && !state.loading;
    }).length;
    onProgress(finished, apiIds.length);

    const allSettled = finished === apiIds.length;
    if (allSettled && Date.now() - lastChangeAt >= RUNTIME_SELF_CHECK_SETTLE_MS) return { timedOut: false };
    if (Date.now() >= deadline) return { timedOut: true };

    await new Promise((resolve) => setTimeout(resolve, RUNTIME_SELF_CHECK_POLL_MS));
  }
}

/**
 * 等某条动作触发的数据源加载完。
 *
 * 表达式按当前 `apis` 求值，所以要等下一条动作开始前数据已经就位，否则
 * 「先查询、再按查询结果写值」这类动作链在自检里会算出和真实点击不一样的参数。
 */
async function waitForApiSettle(
  dataStore: ReturnType<typeof useDataStore>,
  apiId: string,
  overallDeadline: number,
): Promise<void> {
  const deadline = Math.min(Date.now() + RUNTIME_SELF_CHECK_ACTION_WAIT_MS, overallDeadline);
  for (;;) {
    await nextTick();
    const state = dataStore.states[apiId];
    if (state && !state.loading) {
      await new Promise((resolve) => setTimeout(resolve, RUNTIME_SELF_CHECK_ACTION_SETTLE_MS));
      return;
    }
    if (Date.now() >= deadline) return;
    await new Promise((resolve) => setTimeout(resolve, RUNTIME_SELF_CHECK_POLL_MS));
  }
}

function actionApiId(action: Action): string | undefined {
  const apiId = action?.params?.apiId;
  return typeof apiId === 'string' && apiId ? apiId : undefined;
}

/**
 * 事件演练用的 `$event`：真实点击时这里是 MouseEvent / 组件抛出的载荷。
 * 自检没有真实交互，只给一个带事件名的占位对象；表达式里读 `$event.xxx`
 * 会拿到 undefined（表达式引擎的成员访问是 null 安全的），不会伪造业务数据。
 */
function buildSyntheticEvent(target: RuntimeSelfCheckEventTarget): Record<string, unknown> {
  return { type: target.eventName, eventName: target.eventName, target: null, selfCheck: true };
}

/**
 * 按页面里声明的事件逐条跑动作。
 *
 * 为什么不直接点 DOM：事件回调绑在组件内部节点上，用 DOM 点击触发既不稳定，
 * 也拿不到「哪条动作失败」的粒度。这里走真实的事件执行器（runActions + 同一套
 * 表达式上下文），只是把触发源换成了自检。
 *
 * 写请求默认跳过：准生产环境里点击「保存」再跑一遍自检会真的改数据。
 */
async function runEventTargets(
  dataStore: ReturnType<typeof useDataStore>,
  targets: RuntimeSelfCheckEventTarget[],
  definitions: Record<string, ApiDefinition>,
  options: RuntimeSelfCheckRunOptions,
  onProgress: (finished: number, total: number) => void,
): Promise<boolean> {
  const deadline = Date.now() + RUNTIME_SELF_CHECK_EVENT_BUDGET_MS;
  let timedOut = false;

  for (let index = 0; index < targets.length; index += 1) {
    const target = targets[index];
    if (Date.now() >= deadline) {
      timedOut = true;
      break;
    }
    onProgress(index, targets.length);

    const startedAt = Date.now();
    const actions: RuntimeSelfCheckProbeAction[] = [];

    for (const action of target.actions) {
      if (!options.includeWriteRequests && isWriteAction(action, definitions)) {
        actions.push({
          type: action.type,
          apiId: actionApiId(action),
          outcome: 'skipped',
          message: '未勾选「包含写请求」，已跳过',
        });
        continue;
      }

      const { apis, vars } = buildExpressionContext(dataStore.states);
      // silent：自检期间不弹 message 动作的提示，否则一次自检会刷出一屏 toast
      const context: EventContext = { $event: buildSyntheticEvent(target), apis, vars, silent: true };
      let actionFailed = false;
      await runActions([action], context, (_action, result) => {
        if (result.outcome === 'failed') actionFailed = true;
        actions.push({
          type: action.type,
          apiId: actionApiId(action),
          outcome: result.outcome,
          message: result.message,
        });
      });

      const apiId = actionApiId(action);
      if (apiId && (action.type === 'callApi' || action.type === 'refresh')) {
        await waitForApiSettle(dataStore, apiId, deadline);
      }

      // 与 runActions 的中断语义一致：失败后除非显式 continueOnError，否则后面的动作不执行
      if (actionFailed && !action.continueOnError) break;
    }

    dataStore.recordRuntimeSelfCheckEvent({
      elementId: target.elementId,
      elementName: target.elementName,
      eventName: target.eventName,
      nickName: target.nickName,
      startedAt,
      finishedAt: Date.now(),
      outcome: actions.some((action) => action.outcome === 'failed') ? 'failed' : 'ok',
      actions,
    });
    await nextTick();
  }

  onProgress(targets.length, targets.length);
  return timedOut;
}

/**
 * 在画布上真实跑一遍页面并生成报告。
 *
 * 流程：快照 → 清空 autoLoad 状态 → 重挂载画布重放自动加载 → 演练事件动作
 * → 采集与等待 → 构建报告 → 还原。
 * 无论中途是否异常，`finally` 都会把接口状态、变量、选中元素、preview 状态与画布挂载点复原。
 *
 * 自检期间由引擎发起的接口失败**不弹全局错误提示**（请求携带 `silentError`，见
 * `@free-code/utils` 的 pageApiRequest）：失败原文已经进报告，再弹一屏红条只会盖住报告。
 *
 * 前提：调用方已经确认过环境与请求数（见 `confirmRuntimeSelfCheck`）。
 */
export async function runRuntimeSelfCheck(
  app: App,
  options: RuntimeSelfCheckRunOptions = DEFAULT_RUNTIME_SELF_CHECK_OPTIONS,
): Promise<RuntimeSelfCheckReport> {
  const pageStore = usePageStore();
  const dataStore = useDataStore();
  const editorStore = useEditorStore();
  const variableStore = useVariableStore();

  const startedAt = Date.now();
  const pageIdBeforeRun = pageStore.pageId;
  const env = resolveActiveEnv(dataStore.requestConfig.env);
  const definitions = { ...dataStore.definitions };
  const { replayApiIds } = selectRuntimeSelfCheckApiIds(pageStore, definitions);
  const eventTargets = options.includeEvents ? selectRuntimeSelfCheckEvents(pageStore, definitions) : [];
  const realRequestCount = replayApiIds.filter((apiId) => {
    const definition = definitions[apiId];
    return definition?.sourceType === 'api' && definition.useMock !== true;
  }).length;

  const stateSnapshot = dataStore.snapshotStates();
  const variableSnapshot = variableStore.snapshotValues();
  const selectionSnapshot = editorStore.selectedElement;
  const previewSnapshot = editorStore.isPreview;

  const collector = createRuntimeErrorCollector(app);
  editorStore.runtimeSelfCheckRunning = true;
  editorStore.runtimeSelfCheckProgress = { finished: 0, total: replayApiIds.length, phase: 'autoLoad' };
  editorStore.isPreview = true;
  editorStore.selectedElement = null;

  try {
    dataStore.beginRuntimeSelfCheck(replayApiIds);
    // 重挂载画布：挂载型与页面级 autoLoad 都会按「首次进入页面」的语义重放
    editorStore.runtimeSelfCheckRevision += 1;
    await nextTick();

    const settle = await waitForAutoLoadSettle(dataStore, replayApiIds, (finished, total) => {
      editorStore.runtimeSelfCheckProgress = { finished, total, phase: 'autoLoad' };
    });

    // 没有事件要演练时不切阶段，遮罩继续保持「已重放 N/N 个数据源」的终态
    if (eventTargets.length > 0) {
      editorStore.runtimeSelfCheckProgress = { finished: 0, total: eventTargets.length, phase: 'event' };
    }
    const eventsTimedOut =
      eventTargets.length > 0
        ? await runEventTargets(dataStore, eventTargets, definitions, options, (finished, total) => {
            editorStore.runtimeSelfCheckProgress = { finished, total, phase: 'event' };
          })
        : false;

    if (pageStore.pageId !== pageIdBeforeRun) {
      throw new Error('自检期间页面已切换，本次结果已作废');
    }

    const probe = dataStore.runtimeSelfCheck;
    if (!probe) throw new Error('自检探针意外丢失，请重新发起自检');

    return buildRuntimeSelfCheckReport({
      page: pageStore,
      definitions,
      states: dataStore.states,
      variableValues: { ...variableStore.values },
      probe,
      collectedErrors: collector.errors,
      environment: {
        env,
        pageName: pageStore.pageName || '未命名页面',
        startedAt,
        durationMs: Date.now() - startedAt,
        timedOut: settle.timedOut || eventsTimedOut,
        realRequestCount,
        requestedCount: 0,
        eventCount: eventTargets.length,
        skippedWriteCount: 0,
      },
    });
  } finally {
    collector.dispose();
    dataStore.endRuntimeSelfCheck();
    dataStore.restoreStates(stateSnapshot);
    variableStore.restoreValues(variableSnapshot);
    editorStore.setSelectedElement(selectionSnapshot);
    editorStore.isPreview = previewSnapshot;
    // 按恢复后的状态再挂载一次，让画布回到自检前的样子
    editorStore.runtimeSelfCheckRevision += 1;
    editorStore.runtimeSelfCheckProgress = { finished: 0, total: 0, phase: 'autoLoad' };
    editorStore.runtimeSelfCheckRunning = false;
  }
}
