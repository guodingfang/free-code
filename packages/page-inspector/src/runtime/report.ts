import type { ApiDefinition, RuntimeSelfCheckProbeEvent } from '@free-code/types';
import { hasDataContent } from '../analyze/issues';
import { collectReferences } from '../analyze/references';
import { scanPage } from '../analyze/scan';
import type { IssueCounts, ReferenceRecord } from '../analyze/types';
import { collectBoundApiIds } from './preflight';
import type {
  BuildRuntimeSelfCheckReportInput,
  RuntimeSelfCheckIssue,
  RuntimeSelfCheckIssueKind,
  RuntimeSelfCheckRequestOutcome,
  RuntimeSelfCheckReport,
} from './types';

const SEVERITY_ORDER = { error: 0, warning: 1, info: 2 } as const;
const KIND_ORDER: Record<RuntimeSelfCheckIssueKind, number> = {
  api: 0,
  event: 1,
  render: 2,
  variable: 3,
  binding: 4,
  timeout: 5,
  warning: 6,
};

/** 数据形状摘要：结果表里比原始 JSON 更易读 */
function describeDataShape(value: unknown): string {
  if (value === undefined) return '无数据';
  if (value === null) return 'null';
  if (Array.isArray(value)) return value.length ? `数组 · ${value.length} 条` : '空数组';
  if (typeof value === 'string') return value.trim() ? `文本 · ${value.length} 字` : '空字符串';
  if (typeof value === 'object') {
    const keys = Object.keys(value as Record<string, unknown>);
    return keys.length ? `对象 · ${keys.length} 个字段` : '空对象';
  }
  return String(value);
}

/** 失败归类：axios 是传输层错误；配置了 result.code 说明是业务码失败；其余是引擎 / 配置错误 */
function classifyFailure(definition: ApiDefinition | undefined, isAxiosError?: boolean): string {
  if (isAxiosError) return '网络 / HTTP 失败';
  if (definition?.result?.code) return '业务失败（服务端 code 非成功值）';
  return '加载失败';
}

function referenceFields(references: ReferenceRecord[] | undefined) {
  const target = references?.find((reference) => reference.elementId);
  return target
    ? { elementId: target.elementId!, elementName: target.elementName, elementType: target.elementType }
    : {};
}

function requestIssue(
  kind: RuntimeSelfCheckIssueKind,
  id: string,
  severity: RuntimeSelfCheckIssue['severity'],
  title: string,
  detail: string,
  extra: Partial<RuntimeSelfCheckIssue> = {},
): RuntimeSelfCheckIssue {
  return {
    id,
    severity,
    category: 'runtime',
    kind,
    title,
    detail,
    ...extra,
  };
}

/** 按严重级别、再按来源类别排序，保证同样的运行结果每次展示顺序一致 */
export function sortRuntimeSelfCheckIssues(issues: RuntimeSelfCheckIssue[]): RuntimeSelfCheckIssue[] {
  return [...issues].sort((left, right) => {
    const severityDelta = SEVERITY_ORDER[left.severity] - SEVERITY_ORDER[right.severity];
    if (severityDelta) return severityDelta;
    return KIND_ORDER[left.kind] - KIND_ORDER[right.kind];
  });
}

function countIssues(issues: RuntimeSelfCheckIssue[]): IssueCounts {
  return {
    error: issues.filter((issue) => issue.severity === 'error').length,
    warning: issues.filter((issue) => issue.severity === 'warning').length,
    info: issues.filter((issue) => issue.severity === 'info').length,
    total: issues.length,
  };
}

/**
 * 用自检快照构建报告（纯函数）：每个 autoLoad / 组件绑定数据源与每场演练事件各产出一条结果，
 * 失败按网络 / 业务 / 引擎归类；空数据、缺变量、渲染异常与引擎吞掉的告警都进问题列表。
 */
export function buildRuntimeSelfCheckReport(input: BuildRuntimeSelfCheckReportInput): RuntimeSelfCheckReport {
  const { page, definitions, states, variableValues, probe, collectedErrors, environment } = input;
  const scan = scanPage(page);
  const references = collectReferences(page, scan);

  const referencesByApi = new Map<string, ReferenceRecord[]>();
  const referencesByVariable = new Map<string, ReferenceRecord[]>();
  references.forEach((reference) => {
    const bucket =
      reference.kind === 'api' ? referencesByApi : reference.kind === 'variable' ? referencesByVariable : null;
    if (!bucket) return;
    const list = bucket.get(reference.key) || [];
    list.push(reference);
    bucket.set(reference.key, list);
  });

  const issues: RuntimeSelfCheckIssue[] = [];
  const requests: RuntimeSelfCheckRequestOutcome[] = [];

  /** 组件 config.api 绑定的非 autoLoad 数据源：挂载即加载，和 autoLoad 一起产出结果 */
  const boundApiIds = collectBoundApiIds(page).filter((apiId) => !definitions?.[apiId]?.autoLoad);

  /**
   * 单个数据源的结果行与问题：autoLoad 与组件绑定共用同一套归类，
   * 只换触发器标签与 issue id 前缀（两者互斥，同一个数据源不会产出两行）。
   */
  const recordOutcome = (
    apiId: string,
    definition: ApiDefinition | undefined,
    trigger: 'autoLoad' | 'binding',
    mountedElementId?: string,
  ) => {
    const name = definition?.name || apiId;
    const probeRecord = probe.requests[apiId];
    const apiState = states[apiId];
    const durationMs =
      probeRecord?.finishedAt !== undefined ? probeRecord.finishedAt - probeRecord.startedAt : undefined;
    const failedIssueId = trigger === 'autoLoad' ? `runtime:api:${apiId}` : `runtime:binding-api:${apiId}`;
    const pendingIssueId = trigger === 'autoLoad' ? `runtime:pending:${apiId}` : `runtime:binding-pending:${apiId}`;

    if (!probeRecord) {
      requests.push({
        apiId,
        name,
        status: 'skipped',
        message:
          trigger === 'autoLoad'
            ? '自检期间没有触发加载'
            : '自检期间没有触发加载（绑定它的组件可能没有渲染，或数据源已不存在）',
        dataShape: '未加载',
        trigger,
        mountedElementId,
      });
      return;
    }

    if (probeRecord.status === 'failed') {
      requests.push({
        apiId,
        name,
        status: 'failed',
        message: probeRecord.message,
        durationMs,
        dataShape: '加载失败',
        trigger,
        mountedElementId,
      });
      issues.push(
        requestIssue(
          'api',
          failedIssueId,
          'error',
          `${trigger === 'autoLoad' ? '接口' : '组件绑定的接口'}加载失败：${name}`,
          `${classifyFailure(definition, probeRecord.isAxiosError)}。${probeRecord.message || '没有返回错误信息'}（数据源 ${apiId}）`,
          { assetKey: apiId, ...referenceFields(referencesByApi.get(apiId)) },
        ),
      );
      return;
    }

    if (probeRecord.status === 'pending') {
      requests.push({
        apiId,
        name,
        status: 'pending',
        message: '自检结束时仍未完成',
        durationMs,
        dataShape: '加载中',
        trigger,
        mountedElementId,
      });
      issues.push(
        requestIssue(
          'timeout',
          pendingIssueId,
          'warning',
          `接口未在自检窗口内完成：${name}`,
          `数据源 ${apiId} 在自检超时前仍处于加载中，可能是响应过慢或请求未发出。`,
          { assetKey: apiId, ...referenceFields(referencesByApi.get(apiId)) },
        ),
      );
      return;
    }

    const data = apiState?.data;
    const empty = !hasDataContent(data);
    requests.push({
      apiId,
      name,
      status: 'ok',
      durationMs,
      dataShape: describeDataShape(data),
      trigger,
      mountedElementId,
    });
    if (empty) {
      issues.push(
        requestIssue(
          'binding',
          `runtime:empty:${apiId}`,
          'warning',
          `接口返回空数据：${name}`,
          `数据源 ${apiId} 加载成功，但返回的数据为空（${describeDataShape(data)}），绑定它的组件会显示空态。若预期有数据，请检查入参、业务条件与后端数据。`,
          { assetKey: apiId, ...referenceFields(referencesByApi.get(apiId)) },
        ),
      );
    }
  };

  Object.entries(definitions || {}).forEach(([apiId, definition]) => {
    if (!definition?.autoLoad) return;
    const mountedElementId = definition.autoLoadElementId?.trim() || undefined;
    // 挂载目标已删除：运行时本就会跳过，不去等它
    if (mountedElementId && !scan.nodeById.get(mountedElementId)) {
      requests.push({
        apiId,
        name: definition.name || apiId,
        status: 'skipped',
        message: `挂载组件 ${mountedElementId} 不存在，自动加载被跳过`,
        dataShape: '未加载',
        trigger: 'autoLoad',
        mountedElementId,
      });
      return;
    }
    recordOutcome(apiId, definition, 'autoLoad', mountedElementId);
  });

  boundApiIds.forEach((apiId) => recordOutcome(apiId, definitions?.[apiId], 'binding'));

  // 事件动作演练
  const probeEvents = probe.events || [];
  const eventLabel = (event: RuntimeSelfCheckProbeEvent) =>
    `${event.elementName || event.elementId} · ${event.nickName || event.eventName}`;

  // 事件命中的数据源 → 事件归属（用于把事件触发的请求失败挂到具体元素上）
  const eventByApi = new Map<string, RuntimeSelfCheckProbeEvent>();
  probeEvents.forEach((event) => {
    event.actions.forEach((action) => {
      if (action.apiId && !eventByApi.has(action.apiId)) eventByApi.set(action.apiId, event);
    });
  });

  // 事件打到、但不在自动加载 / 组件绑定重放名单里的数据源：补一行「事件触发」的结果
  const replayApiIdSet = new Set([
    ...Object.entries(definitions || {})
      .filter(([, definition]) => Boolean(definition?.autoLoad))
      .map(([apiId]) => apiId),
    ...boundApiIds,
  ]);
  Object.entries(probe.requests || {}).forEach(([apiId, probeRecord]) => {
    if (replayApiIdSet.has(apiId)) return;
    const definition = definitions?.[apiId];
    const name = definition?.name || apiId;
    const origin = eventByApi.get(apiId);
    const attribution = origin
      ? { elementId: origin.elementId, elementName: origin.elementName, origin: eventLabel(origin) }
      : undefined;
    const durationMs =
      probeRecord.finishedAt !== undefined ? probeRecord.finishedAt - probeRecord.startedAt : undefined;

    if (probeRecord.status === 'pending') {
      requests.push({
        apiId,
        name,
        status: 'pending',
        message: '自检结束时仍未完成',
        durationMs,
        dataShape: '加载中',
        trigger: 'event',
      });
      issues.push(
        requestIssue(
          'timeout',
          `runtime:event-pending:${apiId}`,
          'warning',
          `事件触发的接口未在自检窗口内完成：${name}`,
          `数据源 ${apiId} 由事件 ${attribution?.origin || '动作'} 触发，自检超时前仍处于加载中，可能是响应过慢。`,
          { assetKey: apiId, elementId: attribution?.elementId, elementName: attribution?.elementName },
        ),
      );
      return;
    }

    if (probeRecord.status === 'failed') {
      requests.push({
        apiId,
        name,
        status: 'failed',
        message: probeRecord.message,
        durationMs,
        dataShape: '加载失败',
        trigger: 'event',
      });
      issues.push(
        requestIssue(
          'api',
          `runtime:event-api:${apiId}`,
          'error',
          `事件触发的接口失败：${name}`,
          `${classifyFailure(definition, probeRecord.isAxiosError)}。${probeRecord.message || '没有返回错误信息'}${attribution ? `（由 ${attribution.origin} 触发）` : ''}`,
          { assetKey: apiId, elementId: attribution?.elementId, elementName: attribution?.elementName },
        ),
      );
      return;
    }

    requests.push({
      apiId,
      name,
      status: 'ok',
      durationMs,
      dataShape: describeDataShape(states[apiId]?.data),
      trigger: 'event',
    });
  });

  // 事件动作本身失败（runActions 平时只 console.error）
  probeEvents.forEach((event) => {
    const failedActions = event.actions.filter((action) => action.outcome === 'failed');
    if (!failedActions.length) return;
    const actionLabels = failedActions.map((action) => {
      const target = action.apiId ? `${action.type}(${action.apiId})` : action.type;
      return action.message ? `${target}：${action.message}` : target;
    });
    issues.push(
      requestIssue(
        'event',
        `runtime:event:${event.elementId}:${event.eventName}`,
        'error',
        `事件动作失败：${eventLabel(event)}`,
        `执行 ${failedActions.length} 条动作时抛出异常 —— ${actionLabels.join('；')}`,
        {
          assetKey: `${event.elementId}:${event.eventName}`,
          elementId: event.elementId,
          elementName: event.elementName,
        },
      ),
    );
  });

  // 因为「不触发写请求」而跳过的动作：合并成一条 info，避免刷屏
  const skippedActions = probeEvents.flatMap((event) =>
    event.actions.filter((action) => action.outcome === 'skipped' && action.apiId).map((action) => ({ event, action })),
  );
  if (skippedActions.length) {
    issues.push(
      requestIssue(
        'event',
        'runtime:event-skipped-writes',
        'info',
        `已跳过 ${skippedActions.length} 个写请求动作`,
        `本次自检未勾选「包含写请求」，以下事件动作没有执行：${skippedActions
          .map(({ event, action }) => `${eventLabel(event)} → ${action.apiId}`)
          .join('；')}`,
      ),
    );
  }

  // 变量：被组件引用但运行时没有值
  referencesByVariable.forEach((records, variableName) => {
    if (variableValues[variableName] !== undefined) return;
    issues.push(
      requestIssue(
        'variable',
        `runtime:variable:${variableName}`,
        'warning',
        `变量没有值：${variableName}`,
        `组件引用了变量 ${variableName}，但自检结束时它仍是 undefined。可能没有定义默认值，也没有任何接口 / 事件写入它。`,
        { assetKey: variableName, ...referenceFields(records) },
      ),
    );
  });

  // 渲染 / 生命周期异常与被引擎吞掉的告警
  collectedErrors.forEach((error, index) => {
    const isWarning = error.source === 'console';
    const kind: RuntimeSelfCheckIssueKind = isWarning ? 'warning' : 'render';
    const sourceLabel =
      error.source === 'console'
        ? '引擎告警'
        : error.source === 'unhandledrejection'
          ? '未处理的 Promise 异常'
          : '运行时异常';
    // 采集器只拿到 elementId，组件名 / 类型在这里按页面树补齐
    const node = error.elementId ? scan.nodeById.get(error.elementId) : undefined;
    issues.push(
      requestIssue(
        kind,
        `runtime:${kind}:${index}`,
        isWarning ? 'warning' : 'error',
        `${sourceLabel}${error.componentName ? `（${error.componentName}）` : ''}`,
        error.message,
        {
          elementId: error.elementId,
          elementName: error.elementName || node?.name,
          elementType: error.elementType || node?.type,
        },
      ),
    );
  });

  if (environment.timedOut) {
    issues.push(
      requestIssue(
        'timeout',
        'runtime:timeout',
        'warning',
        '自检等待超时',
        `数据源在 ${Math.round(environment.durationMs / 1000)} 秒内没有全部结束，部分结果可能缺失。可稍后重跑，或检查响应过慢的接口。`,
      ),
    );
  }

  const sortedIssues = sortRuntimeSelfCheckIssues(issues);
  return {
    environment: {
      ...environment,
      requestedCount: Object.keys(probe.requests || {}).length,
      eventCount: probeEvents.length,
      skippedWriteCount: skippedActions.length,
    },
    issues: sortedIssues,
    issueCounts: countIssues(sortedIssues),
    requests,
    timedOut: environment.timedOut,
  };
}
