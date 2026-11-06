import {
  CHART_TYPES,
  CONTAINER_TYPES,
  FORM_ITEM_TYPES,
  KNOWN_COMPONENT_TYPES,
  TABLE_TYPES,
  labelOfType,
} from './taxonomy';
import type { ElementNode, PageInspectorSnapshot, PageMetrics, PageScanResult, TypeDistributionItem } from './types';

/** 页面保存时实际落库的内容（不含运行时派生字段） */
function buildSchemaPayload(snapshot: PageInspectorSnapshot) {
  return {
    pageId: snapshot.pageId,
    pageName: snapshot.pageName,
    moduleId: snapshot.moduleId,
    config: snapshot.config,
    events: snapshot.events,
    apis: snapshot.apis,
    variables: snapshot.variables,
    dicts: snapshot.dicts,
    styleSetIds: snapshot.styleSetIds,
    elements: snapshot.elements,
    elementsMap: snapshot.elementsMap,
  };
}

function utf8ByteLength(text: string): number {
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(text).length;
  // 兜底：极端环境下没有 TextEncoder（例如老式 jsdom），按 UTF-16 长度粗估
  return text.length * 2;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function countEventActions(events: unknown): number {
  if (!Array.isArray(events)) return 0;
  return events.reduce((total, event: any) => {
    return total + (Array.isArray(event?.actions) ? event.actions.length : 0);
  }, 0);
}

export function buildMetrics(snapshot: PageInspectorSnapshot, scan: PageScanResult): PageMetrics {
  const elementsMap = snapshot.elementsMap || {};
  const apis = snapshot.apis || {};

  let maxDepth = 0;
  let leafCount = 0;
  let containerCount = 0;
  let formItemCount = 0;
  let chartCount = 0;
  let tableCount = 0;
  let customElementCount = 0;
  let eventActionCount = 0;

  scan.nodes.forEach((node) => {
    maxDepth = Math.max(maxDepth, node.depth);
    if (node.childIds.length === 0) leafCount += 1;
    if (CONTAINER_TYPES.has(node.type)) containerCount += 1;
    if (FORM_ITEM_TYPES.has(node.type)) formItemCount += 1;
    if (CHART_TYPES.has(node.type)) chartCount += 1;
    if (TABLE_TYPES.has(node.type)) tableCount += 1;
    if (!KNOWN_COMPONENT_TYPES.has(node.type)) customElementCount += 1;
    eventActionCount += countEventActions(elementsMap[node.id]?.config?.events);
  });

  // 在循环外归约，避免 `maxChildren` 被控制流窄化成 null（回调里的赋值不参与窄化）
  const widestNode = scan.nodes.reduce<ElementNode | null>((current, node) => {
    if (!current || node.childIds.length > current.childIds.length) return node;
    return current;
  }, null);
  const maxChildren: PageMetrics['maxChildren'] =
    widestNode && widestNode.childIds.length > 0
      ? { count: widestNode.childIds.length, parentName: widestNode.name, parentType: widestNode.type }
      : null;

  eventActionCount += countEventActions(snapshot.config?.events);

  let schemaBytes: number;
  try {
    schemaBytes = utf8ByteLength(JSON.stringify(buildSchemaPayload(snapshot)) || '');
  } catch {
    schemaBytes = 0;
  }

  const distribution = new Map<string, number>();
  scan.nodes.forEach((node) => {
    const type = node.type || 'Unknown';
    distribution.set(type, (distribution.get(type) || 0) + 1);
  });
  const typeDistribution: TypeDistributionItem[] = Array.from(distribution.entries())
    .map(([type, count]) => ({ type, label: labelOfType(type), count }))
    .sort((left, right) => right.count - left.count || left.type.localeCompare(right.type));

  const apiList = Object.values(apis);
  return {
    elementCount: scan.nodes.length,
    rootCount: scan.rootIds.length,
    leafCount,
    maxDepth,
    maxChildren: maxChildren && maxChildren.count > 0 ? maxChildren : null,
    containerCount,
    formItemCount,
    chartCount,
    tableCount,
    customElementCount,
    apiCount: apiList.length,
    autoLoadApiCount: apiList.filter((definition) => !!definition?.autoLoad).length,
    variableCount: (snapshot.variables || []).length,
    dictCount: (snapshot.dicts || []).length,
    eventActionCount,
    schemaBytes,
    schemaSizeLabel: formatBytes(schemaBytes),
    typeDistribution,
  };
}
