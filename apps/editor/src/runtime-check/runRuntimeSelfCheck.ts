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

/** 超时按「部分完成」出报告，不无限挂住编辑器 */
const RUNTIME_SELF_CHECK_TIMEOUT_MS = 20_000;
/** 全部数据源结束后再观察这么久，等二次渲染 / 变量写入落定 */
const RUNTIME_SELF_CHECK_SETTLE_MS = 1_200;
const RUNTIME_SELF_CHECK_POLL_MS = 100;
/** 事件演练总预算（所有事件合计），避免锁住编辑器过久 */
const RUNTIME_SELF_CHECK_EVENT_BUDGET_MS = 20_000;
/** 单条事件动作触发的接口最长等待 */
const RUNTIME_SELF_CHECK_ACTION_WAIT_MS = 10_000;
/** 动作触发的接口结束后再观察这么久才继续（让写入 / 重渲染落定） */
const RUNTIME_SELF_CHECK_ACTION_SETTLE_MS = 300;

export type { RuntimeSelfCheckRunOptions };

interface SettleResult {
  timedOut: boolean;
}

/** 每个 apiId 有状态且非 loading 后再静默 SETTLE_MS；始终没触发的由构建层标「未完成」。 */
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

/** 表达式按当前 `apis` 求值，必须等下一条动作前数据就位，否则动作链参数与真实点击不同。 */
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
 * 自检没有真实交互，只给带事件名的占位对象；`$event.xxx` 为 undefined（成员访问 null 安全），不伪造业务数据。
 */
function buildSyntheticEvent(target: RuntimeSelfCheckEventTarget): Record<string, unknown> {
  return { type: target.eventName, eventName: target.eventName, target: null, selfCheck: true };
}

/**
 * 走真实事件执行器（runActions + 同一套表达式上下文）而非 DOM 点击：可获得单条动作失败粒度。
 * 写请求默认跳过，避免在准生产环境真的改数据。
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
      // silent：避免一次自检刷出一屏 toast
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

      // 与 runActions 一致：失败后除非 continueOnError，否则不继续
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
 * 在画布上真实跑一遍页面并生成报告：快照 → 重放 autoLoad → 演练事件 → 汇报 → `finally` 复原。
 * 自检期间的接口失败不弹全局提示（`silentError`），原文已进报告。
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
    // 重挂载画布：挂载型与页面级 autoLoad 按「首次进入页面」语义重放
    editorStore.runtimeSelfCheckRevision += 1;
    await nextTick();

    const settle = await waitForAutoLoadSettle(dataStore, replayApiIds, (finished, total) => {
      editorStore.runtimeSelfCheckProgress = { finished, total, phase: 'autoLoad' };
    });

    // 无事件演练时不切阶段，遮罩保持「已重放 N/N」终态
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
    // 按恢复后的状态再挂载一次，让画布回到自检前
    editorStore.runtimeSelfCheckRevision += 1;
    editorStore.runtimeSelfCheckProgress = { finished: 0, total: 0, phase: 'autoLoad' };
    editorStore.runtimeSelfCheckRunning = false;
  }
}
