import type { Action, ApiDefinition } from '@free-code/types';
import { scanPage } from '../analyze/scan';
import type { PageInspectorSnapshot } from '../analyze/types';
import type { RuntimeSelfCheckEventTarget, RuntimeSelfCheckPreflight } from './types';

function autoLoadDefinitions(definitions: Record<string, ApiDefinition>): ApiDefinition[] {
  return Object.values(definitions || {}).filter((definition) => Boolean(definition?.autoLoad));
}

/** 挂载型自动加载的目标组件是否还在页面树里（不在 = 运行时会被跳过） */
function isAutoLoadTargetMissing(nodeById: Map<string, { id: string }>, definition: ApiDefinition): boolean {
  const elementId = definition.autoLoadElementId?.trim();
  if (!elementId) return false;
  return !nodeById.get(elementId);
}

/**
 * 组件上 `config.api.apiId` 绑定的数据源（按页面树顺序去重）：未勾 autoLoad 也会在挂载时由
 * FreeRender 的 ensureLoaded 立即加载，故自检必须与 autoLoad 一起重放，否则绑定接口在报告里整块缺失。
 */
export function collectBoundApiIds(page: PageInspectorSnapshot): string[] {
  const elementsMap = page.elementsMap || {};
  const ids: string[] = [];
  const seen = new Set<string>();
  scanPage(page).nodes.forEach((node) => {
    const apiId = elementsMap[node.id]?.config?.api?.apiId;
    if (typeof apiId !== 'string') return;
    const normalized = apiId.trim();
    if (!normalized || seen.has(normalized)) return;
    seen.add(normalized);
    ids.push(normalized);
  });
  return ids;
}

/** 自检要覆盖的数据源：autoLoad（按定义顺序）+ 组件绑定中非 autoLoad 的部分 */
function splitRuntimeSelfCheckApiIds(page: PageInspectorSnapshot, definitions: Record<string, ApiDefinition>) {
  const autoLoadIds = Object.keys(definitions || {}).filter((apiId) => Boolean(definitions[apiId]?.autoLoad));
  const autoLoadIdSet = new Set(autoLoadIds);
  const boundIds = collectBoundApiIds(page).filter((apiId) => !autoLoadIdSet.has(apiId));
  return { autoLoadIds, boundIds };
}

/** 动作是否会打到非 GET 数据源（写请求） */
export function isWriteAction(action: Action, definitions: Record<string, ApiDefinition>): boolean {
  if (action?.type !== 'callApi' && action?.type !== 'refresh') return false;
  const apiId = action.params?.apiId;
  if (typeof apiId !== 'string' || !apiId) return false;
  const method = (definitions[apiId]?.method || 'GET').toUpperCase();
  return method !== 'GET';
}

function actionApiId(action: Action): string | undefined {
  const apiId = action?.params?.apiId;
  return typeof apiId === 'string' && apiId ? apiId : undefined;
}

/**
 * 待演练的事件：元素上声明的、带动作的 config.events（按页面树顺序）。
 *
 * 只收集声明，不执行；执行在编辑器编排层完成（它才能访问 pinia 与 runActions）。
 */
export function selectRuntimeSelfCheckEvents(
  page: PageInspectorSnapshot,
  definitions: Record<string, ApiDefinition>,
): RuntimeSelfCheckEventTarget[] {
  const scan = scanPage(page);
  const targets: RuntimeSelfCheckEventTarget[] = [];
  scan.nodes.forEach((node) => {
    const events = page.elementsMap?.[node.id]?.config?.events;
    if (!Array.isArray(events)) return;
    events.forEach((event) => {
      const actions = Array.isArray(event?.actions) ? event.actions : [];
      if (!actions.length || !event?.eventName) return;
      targets.push({
        elementId: node.id,
        elementName: node.name,
        elementType: node.type,
        eventName: event.eventName,
        nickName: event.nickName,
        actions,
      });
    });
  });
  return targets;
}

/** 事件里引用的数据源（用于预检展示「事件会打哪些接口」） */
export function collectEventApiIds(targets: RuntimeSelfCheckEventTarget[]): string[] {
  const ids = new Set<string>();
  targets.forEach((target) => {
    target.actions.forEach((action) => {
      const apiId = actionApiId(action);
      if (apiId) ids.add(apiId);
    });
  });
  return [...ids];
}

/**
 * 自检预检：统计本次会重放多少数据源（autoLoad + 组件绑定）、会演练多少事件、
 * 其中多少会发真实 / 写请求。
 * 供「开始自检」确认弹框与运行页签顶部展示，避免用户在不知情的情况下打真实接口。
 */
export function buildRuntimeSelfCheckPreflight(
  page: PageInspectorSnapshot,
  env: string,
  definitions?: Record<string, ApiDefinition>,
): RuntimeSelfCheckPreflight {
  const resolvedDefinitions = definitions ?? page.apis ?? {};
  const targets = autoLoadDefinitions(resolvedDefinitions);
  const { autoLoadIds, boundIds } = splitRuntimeSelfCheckApiIds(page, resolvedDefinitions);
  const nodeById = scanPage(page).nodeById;
  // 统计口径覆盖本次真正会加载的全部数据源；绑定到了不存在的定义按「运行时会报未找到数据源」处理，不计入分类
  const replayDefinitions = [...autoLoadIds, ...boundIds]
    .map((apiId) => resolvedDefinitions[apiId])
    .filter((definition): definition is ApiDefinition => Boolean(definition));
  const isApi = (definition: ApiDefinition) => definition.sourceType === 'api';
  const isRealRequest = (definition: ApiDefinition) => isApi(definition) && definition.useMock !== true;
  const missingTargets = targets.filter((definition) => isAutoLoadTargetMissing(nodeById, definition));
  const eventTargets = selectRuntimeSelfCheckEvents(page, resolvedDefinitions);
  const actions = eventTargets.flatMap((target) => target.actions);

  return {
    env,
    autoLoadCount: targets.length,
    boundCount: boundIds.length,
    realRequestCount: replayDefinitions.filter(isRealRequest).length,
    mockCount: replayDefinitions.filter((definition) => isApi(definition) && definition.useMock === true).length,
    expressionCount: replayDefinitions.filter((definition) => definition.sourceType === 'expression').length,
    staticCount: replayDefinitions.filter((definition) => definition.sourceType === 'static').length,
    mountedCount: targets.filter((definition) => Boolean(definition.autoLoadElementId?.trim())).length,
    autoLoadNames: targets.map((definition) => definition.name || definition.id),
    boundNames: boundIds.map((apiId) => resolvedDefinitions[apiId]?.name || apiId),
    skippedNames: missingTargets.map((definition) => definition.name || definition.id),
    eventCount: eventTargets.length,
    writeActionCount: actions.filter((action) => isWriteAction(action, resolvedDefinitions)).length,
    eventNames: eventTargets.map(
      (target) => `${target.elementName || target.eventName} · ${target.nickName || target.eventName}`,
    ),
  };
}

/**
 * 本次自检要重放的数据源：autoLoad（挂载目标必须存在）+ 组件绑定的非 autoLoad 数据源。
 * 挂载目标已删除的数据源在运行时本就会被跳过，放进重放列表只会白等到超时。
 */
export function selectRuntimeSelfCheckApiIds(
  page: PageInspectorSnapshot,
  definitions: Record<string, ApiDefinition>,
): { replayApiIds: string[]; skippedApiIds: string[]; boundApiIds: string[] } {
  const nodeById = scanPage(page).nodeById;
  const { boundIds } = splitRuntimeSelfCheckApiIds(page, definitions);
  const replayApiIds: string[] = [];
  const skippedApiIds: string[] = [];
  Object.entries(definitions || {}).forEach(([apiId, definition]) => {
    if (!definition?.autoLoad) return;
    if (isAutoLoadTargetMissing(nodeById, definition)) skippedApiIds.push(apiId);
    else replayApiIds.push(apiId);
  });
  replayApiIds.push(...boundIds);
  return { replayApiIds, skippedApiIds, boundApiIds: boundIds };
}
