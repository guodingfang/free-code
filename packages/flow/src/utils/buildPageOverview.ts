import type { FlowNode, FlowEdge } from '../types';
import { componentIconMap } from '@free-code/icons/componentIconMap';
import { isPropBinding } from '@free-code/types';
import { COMP_PORT_DEFS } from './ports';
import { FLOW_COLORS } from './flowColors';

/**
 * 整页数据流总览：纯函数推导节点 + 连线（不依赖 Pinia / 组件注册表）。
 * 变量/字典在左泳道、接口在右列；端口走空带原则，横向线段只出现在空带里以防切到同排兄弟。
 */

export interface PageOverviewSource {
  elements?: Array<{
    id: string;
    type?: string;
    name?: string;
    elements?: any[];
    slots?: Array<{ name?: string; elements?: any[] }>;
    [key: string]: any;
  }>;
  elementsMap?: Record<string, any>;
  apis?: Record<string, any>;
  dicts?: Array<{ dictType?: string; dictTypeName?: string }>;
  variables?: Array<{ name?: string; type?: string; defaultValue?: any }>;
  /** apiId → 运行时状态（dataStore.states） */
  apiStates?: Record<string, { loading?: boolean; error?: unknown; data?: unknown }>;
  /** dictType → 运行时状态（dictStore.dicts） */
  dictStates?: Record<string, { loading?: boolean; error?: unknown }>;
}

export interface PageOverviewResult {
  nodes: FlowNode[];
  edges: FlowEdge[];
}

const PAD_TOP = 70;
const X_SLOT = 210;
const Y_STEP = 120;
const COMPONENT_HEIGHT = 64;
const COMPONENT_WIDTH = 196;
const DATA_NODE_HEIGHT = 64;
const DATA_OUT_OFFSET = 0.3;
const LEFT_X0 = 24;
const LEFT_LANE_GAP = 64;
const CORRIDOR_LEFT = 120;
const CORRIDOR_RIGHT = 140;
const UNDER_STEP = 72;
const TOP_GAP_BASE = 8;
const BOX_GAP = 8;
const COMP_FALLBACK_ICON = 'lucide:blocks';
const CONTAINER_ACCENT = FLOW_COLORS.containerAccent;
const LEAF_ACCENT = FLOW_COLORS.leafAccent;

const DATA_ICONS: Record<string, string> = {
  api: 'lucide:database',
  static: 'lucide:database',
  database: 'lucide:database',
  expression: 'lucide:braces',
  dict: 'lucide:book-open',
  variable: 'lucide:braces',
};
const DATA_ICON_FALLBACK = 'lucide:database';

const SOURCE_LABELS: Record<string, string> = {
  api: '接口',
  database: '数据库',
  static: '静态数据',
  expression: '表达式',
  dict: '字典',
  variable: '变量',
};

interface BindInfo {
  apiId?: string;
  dictType?: string;
  sourceField?: string;
  transforms?: any[];
}

/** 兼容 modern ApiRef 与旧 config.api/top-level api 两种绑定形态 */
function readBind(component: any): BindInfo | null {
  const apiConfig = component?.config?.api;
  if (apiConfig && typeof apiConfig === 'object') {
    if (typeof apiConfig.apiId === 'string' && apiConfig.apiId) {
      return { apiId: apiConfig.apiId, sourceField: apiConfig.sourceField || '', transforms: apiConfig.transforms };
    }
    if (typeof apiConfig.dictType === 'string' && apiConfig.dictType) return { dictType: apiConfig.dictType };
    if (typeof apiConfig.id === 'string' && apiConfig.id) {
      return { apiId: apiConfig.id, sourceField: apiConfig.sourceField || apiConfig.source || '' };
    }
  }
  const topLevelApi = component?.api;
  if (topLevelApi && typeof topLevelApi === 'object' && typeof topLevelApi.id === 'string' && topLevelApi.id) {
    return { apiId: topLevelApi.id, sourceField: topLevelApi.sourceField || '' };
  }
  return null;
}

function collectText(value: any): string {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value);
  } catch {
    return '';
  }
}

export function buildPageOverview(source: PageOverviewSource = {}): PageOverviewResult {
  const map = source.elementsMap || {};
  const apis = source.apis || {};
  const dicts = source.dicts || [];
  const variables = source.variables || [];
  const apiStates = source.apiStates || {};
  const dictStates = source.dictStates || {};

  const apiKeys = new Set(Object.keys(apis));
  const dictKeys = new Set(dicts.map((dict) => dict.dictType).filter(Boolean) as string[]);
  const varNames = new Set(variables.map((variable) => variable.name).filter(Boolean) as string[]);

  const childList: Record<string, Array<{ id: string; slot: string | null }>> = {};
  const childSlotOf: Record<string, { parent: string; slot: string | null }> = {};
  const registerNode = (item: any) => {
    if (!item || typeof item.id !== 'string' || childList[item.id]) return;
    const kids: Array<{ id: string; slot: string | null }> = [];
    const childNodes: any[] = [];
    (Array.isArray(item.elements) ? item.elements : []).forEach((child: any) => {
      if (child && typeof child.id === 'string') {
        kids.push({ id: child.id, slot: null });
        childNodes.push(child);
      }
    });
    (Array.isArray(item.slots) ? item.slots : []).forEach((slot: any) => {
      if (!slot || !Array.isArray(slot.elements)) return;
      const slotName = typeof slot.name === 'string' ? slot.name : null;
      slot.elements.forEach((child: any) => {
        if (child && typeof child.id === 'string') {
          kids.push({ id: child.id, slot: slotName });
          childNodes.push(child);
        }
      });
    });
    childList[item.id] = kids;
    kids.forEach((kid) => {
      childSlotOf[kid.id] = { parent: item.id, slot: kid.slot };
    });
    // 递归整棵子树；重复 id / 环会撞上入口守卫直接返回。
    childNodes.forEach(registerNode);
  };
  // ⚠️ 顺序与递归都不可省：registerNode 先写先赢，elements 树是结构唯一来源、必须先行；
  // map 条目已扁平不含子树，只兜底孤儿。只登记顶层会让深度 ≥2 的组件塌成叶子。
  (source.elements || []).forEach(registerNode);
  Object.values(map).forEach(registerNode);

  const hasEl = (id: string) => !!map[id];

  const roots: string[] = [];
  (source.elements || []).forEach((element) => {
    if (hasEl(element.id) && !roots.includes(element.id)) roots.push(element.id);
  });
  if (!roots.length) {
    const childRefs = new Set<string>();
    Object.keys(childList).forEach((parentId) => childList[parentId].forEach((child) => childRefs.add(child.id)));
    Object.keys(map).forEach((id) => {
      if (!childRefs.has(id)) roots.push(id);
    });
  }

  const laneXs: { variable?: number; dict?: number } = {};
  let laneCursor = LEFT_X0;
  if (variables.length) {
    laneXs.variable = laneCursor;
    laneCursor += COMPONENT_WIDTH + LEFT_LANE_GAP;
  }
  if (dicts.length) {
    laneXs.dict = laneCursor;
    laneCursor += COMPONENT_WIDTH + LEFT_LANE_GAP;
  }
  const hasLeftLane = variables.length > 0 || dicts.length > 0;
  const TREE_X0 = hasLeftLane ? laneCursor + (CORRIDOR_LEFT - LEFT_LANE_GAP) : 48;

  const componentPositions: Record<string, { x: number; y: number }> = {};
  const hasChildren: Record<string, boolean> = {};
  const reachable = new Set<string>();
  let leafCursor = 0;
  const place = (id: string, depth: number): { lo: number; hi: number } => {
    reachable.add(id);
    const kids = (childList[id] || []).map((kid) => kid.id).filter(hasEl);
    hasChildren[id] = kids.length > 0;
    if (!kids.length) {
      const slot = leafCursor;
      leafCursor += 1;
      componentPositions[id] = { x: TREE_X0 + slot * X_SLOT, y: PAD_TOP + depth * Y_STEP };
      return { lo: slot, hi: slot };
    }
    let low = Infinity;
    let high = -Infinity;
    kids.forEach((kid) => {
      const childSpan = place(kid, depth + 1);
      if (childSpan.lo < low) low = childSpan.lo;
      if (childSpan.hi > high) high = childSpan.hi;
    });
    componentPositions[id] = { x: TREE_X0 + ((low + high) / 2) * X_SLOT, y: PAD_TOP + depth * Y_STEP };
    return { lo: low, hi: high };
  };
  roots.forEach((rootId) => place(rootId, 0));
  const componentIds = Array.from(reachable);
  const componentCenter = (id: string) => (componentPositions[id]?.y ?? PAD_TOP) + COMPONENT_HEIGHT / 2;

  const rowYOf = new Map<number, string[]>();
  componentIds.forEach((id) => {
    const rowY = componentPositions[id]?.y ?? PAD_TOP;
    const rowIds = rowYOf.get(rowY) || [];
    rowIds.push(id);
    rowYOf.set(rowY, rowIds);
  });
  const rowTops = Array.from(rowYOf.keys());
  const maxRowTop = Math.max(...rowTops);
  const isLeftmostOfRow: Record<string, boolean> = {};
  const isRightmostOfRow: Record<string, boolean> = {};
  rowYOf.forEach((ids) => {
    const sorted = [...ids].sort((leftId, rightId) => componentPositions[leftId].x - componentPositions[rightId].x);
    sorted.forEach((id, index) => {
      isLeftmostOfRow[id] = index === 0;
      isRightmostOfRow[id] = index === sorted.length - 1;
    });
  });
  const rowAboveBottom = (rowY: number): number | null => {
    let aboveBottom = -Infinity;
    rowTops.forEach((rowTop) => {
      if (rowTop < rowY) aboveBottom = Math.max(aboveBottom, rowTop + COMPONENT_HEIGHT);
    });
    return aboveBottom === -Infinity ? null : aboveBottom;
  };

  const underCount = { n: 0 };
  const underRailY = () => maxRowTop + COMPONENT_HEIGHT + 12 + underCount.n++ * UNDER_STEP;
  const topGapCounts = new Map<number, number>();
  const topGapRailY = (rowY: number): number => {
    const above = rowAboveBottom(rowY);
    const count = topGapCounts.get(rowY) || 0;
    topGapCounts.set(rowY, count + 1);
    const base = above === null ? rowY - 40 : above;
    return Math.min(base + TOP_GAP_BASE + count * 16, rowY - 6);
  };

  interface TriggerDesc {
    comp: string;
    apiId: string;
    label: string;
    kind: 'call' | 'refresh';
  }
  const bindings: Array<{ comp: string; apiId?: string; dictType?: string; sourceField: string }> = [];
  const triggers: TriggerDesc[] = [];
  const triggerLabels: Record<string, string[]> = {};
  const apiRel: Record<string, { consumers: Set<string>; triggers: Set<string>; readers: Set<string> }> = {};
  const dictRel: Record<string, Set<string>> = {};
  const varRel: Record<string, Set<string>> = {};

  const relApi = (apiId: string) =>
    (apiRel[apiId] = apiRel[apiId] || { consumers: new Set(), triggers: new Set(), readers: new Set() });

  componentIds.forEach((id) => {
    const element = map[id];
    if (!element) return;

    const bindInfo = readBind(element);
    if (bindInfo?.apiId && apiKeys.has(bindInfo.apiId)) {
      relApi(bindInfo.apiId).consumers.add(id);
      bindings.push({ comp: id, apiId: bindInfo.apiId, sourceField: bindInfo.sourceField || '' });
    } else if (bindInfo?.dictType && dictKeys.has(bindInfo.dictType)) {
      (dictRel[bindInfo.dictType] = dictRel[bindInfo.dictType] || new Set()).add(id);
      bindings.push({ comp: id, dictType: bindInfo.dictType, sourceField: '' });
    }

    const events = Array.isArray(element?.config?.events) ? element.config.events : [];
    events.forEach((event: any) => {
      const eventLabel = event?.nickName || event?.eventName || '事件';
      (Array.isArray(event?.actions) ? event.actions : []).forEach((action: any) => {
        const apiId = action?.params?.apiId;
        if (!apiId || !apiKeys.has(apiId)) return;
        if (action?.type === 'callApi' || action?.type === 'refresh') {
          relApi(apiId).triggers.add(id);
          triggers.push({ comp: id, apiId, label: eventLabel, kind: action.type === 'refresh' ? 'refresh' : 'call' });
          if (!triggerLabels[id]) triggerLabels[id] = [];
          if (!triggerLabels[id].includes(eventLabel)) triggerLabels[id].push(eventLabel);
        }
      });
    });

    const parts = [
      element?.config?.props,
      element?.config?.events,
      element?.config?.api,
      element?.config?.source,
      element?.api,
    ].filter((part) => part !== undefined && part !== null);
    const text = parts.map(collectText).join('|');

    // 变量引用三种写法都要收：{{ vars.name }}、{{ vars["中文名"] }}，以及表单项
    // props.formItem.name ↔ vars[name] 的两向绑定（无文本标记，只能按字段名归属）。
    const collectVarRef = (name: string | undefined) => {
      if (name && varNames.has(name)) (varRel[name] = varRel[name] || new Set()).add(id);
    };
    for (const varMatch of text.matchAll(/vars\.([A-Za-z0-9_$]+)|vars\s*\[\s*(['"])(.*?)\2\s*\]/g)) {
      collectVarRef(varMatch[1] || varMatch[3]);
    }
    const fieldName = element?.config?.props?.formItem?.name;
    if (typeof fieldName === 'string') {
      collectVarRef(fieldName);
      // 字段名可能是对象属性路径（如 searchParams.name），归属到根变量
      const rootName = fieldName.split('.')[0];
      if (rootName !== fieldName) collectVarRef(rootName);
    }

    for (const apiMatch of text.matchAll(/apis\.([A-Za-z0-9_$-]+)|apis\s*\[\s*(['"])(.*?)\2\s*\]/g)) {
      const apiId = apiMatch[1] || apiMatch[3];
      if (!apiKeys.has(apiId)) continue;
      if (!bindings.some((bind) => bind.comp === id && bind.apiId === apiId)) relApi(apiId).readers.add(id);
    }

    // PropBinding 描述符（props 内 { __bind }，可嵌套）纯文本扫描覆盖不到，需深扫。
    const walkPropBinding = (value: any) => {
      if (isPropBinding(value)) {
        if (value.__bind === 'var') collectVarRef(value.varKey);
        else if (value.__bind === 'dict' && typeof value.dictType === 'string' && dictKeys.has(value.dictType)) {
          const dictType = value.dictType;
          if (!bindings.some((bind) => bind.comp === id && bind.dictType === dictType)) {
            (dictRel[dictType] = dictRel[dictType] || new Set()).add(id);
            bindings.push({ comp: id, dictType, sourceField: '' });
          }
        } else if (value.__bind === 'api' && typeof value.apiId === 'string' && apiKeys.has(value.apiId)) {
          const apiId = value.apiId;
          if (!bindings.some((bind) => bind.comp === id && bind.apiId === apiId)) relApi(apiId).readers.add(id);
        }
        return;
      }
      if (Array.isArray(value)) value.forEach(walkPropBinding);
      else if (value && typeof value === 'object') Object.values(value).forEach(walkPropBinding);
    };
    if (element?.config?.props) walkPropBinding(element.config.props);
  });

  // 端口取向：同排最外侧走侧面直连；最底行叶子右侧走树底空带、左侧走行顶；
  // 其余组件走所在行上方空隙。返回目标端口与需对齐的空带 y。
  const providerTarget = (compId: string, fromSide: 'left' | 'right') => {
    const isDeepestLeaf = !hasChildren[compId] && (componentPositions[compId]?.y ?? 0) === maxRowTop;
    const outsideFree = fromSide === 'left' ? isLeftmostOfRow[compId] || false : isRightmostOfRow[compId] || false;
    if (outsideFree) {
      return { handle: fromSide === 'left' ? 'data-in' : 'data-in-r', rail: null };
    }
    if (isDeepestLeaf) {
      if (fromSide === 'right') return { handle: 'data-in-b', rail: underRailY() };
      return { handle: 'data-in-t', rail: topGapRailY(componentPositions[compId].y) };
    }
    return { handle: 'data-in-t', rail: topGapRailY(componentPositions[compId].y) };
  };

  const componentNodeIds: Record<string, string> = {};
  componentIds.forEach((id) => {
    componentNodeIds[id] = `comp-${id}`;
  });
  const componentHandles: Record<string, Set<string>> = {};
  const handleOf = (componentNodeId: string) =>
    (componentHandles[componentNodeId] = componentHandles[componentNodeId] || new Set());
  componentIds.forEach((id) => {
    const componentNodeId = componentNodeIds[id];
    if (childSlotOf[id]) handleOf(componentNodeId).add('tree-in');
    if (hasChildren[id]) handleOf(componentNodeId).add('tree-out');
  });

  const nodeById: Record<string, FlowNode> = {};

  interface EdgeSpec {
    id: string;
    source: string;
    target: string;
    sourceHandle: string;
    targetHandle: string;
    label: string;
    marker: string;
    color: string;
    dash?: string;
    width?: number;
    opacity?: number;
    railY?: number | null;
  }
  const edgeSpecs: EdgeSpec[] = [];
  const usedPair = new Set<string>();

  // 此时数据节点尚未创建，不做 nodeById 存在性检查（键都已在 apiKeys/dictKeys 内）。
  bindings.forEach((bind, index) => {
    const source = bind.apiId ? `api-${bind.apiId}` : bind.dictType ? `dict-${bind.dictType}` : '';
    if (!source) return;
    const componentNodeId = componentNodeIds[bind.comp];
    if (!componentNodeId) return;
    if (bind.dictType) {
      const port = providerTarget(bind.comp, 'left');
      const used = handleOf(componentNodeId);
      // data-in 已被别的边占用时改走 data-in2
      const targetHandle = port.rail === null && used.has('data-in') ? 'data-in2' : port.handle;
      handleOf(componentNodeId).add(targetHandle);
      edgeSpecs.push({
        id: `bind-${source}-${componentNodeId}-${index}`,
        source,
        target: componentNodeId,
        sourceHandle: 'data-out',
        targetHandle,
        label: bind.sourceField || '',
        marker: 'url(#arrow-data)',
        color: FLOW_COLORS.primary,
        width: 1.6,
        railY: port.rail,
      });
    } else if (bind.apiId) {
      const key = `data:${componentNodeId}:${source}`;
      if (usedPair.has(key)) return;
      usedPair.add(key);
      const port = providerTarget(bind.comp, 'right');
      handleOf(componentNodeId).add(port.handle);
      edgeSpecs.push({
        id: `bind-${source}-${componentNodeId}-${index}`,
        source,
        target: componentNodeId,
        sourceHandle: 'data-out',
        targetHandle: port.handle,
        label: bind.sourceField || '',
        marker: 'url(#arrow-data)',
        color: FLOW_COLORS.primary,
        width: 1.6,
        railY: port.rail,
      });
    }
  });

  Object.entries(varRel).forEach(([name, consumers]) => {
    const source = `var-${name}`;
    consumers.forEach((compId) => {
      const componentNodeId = componentNodeIds[compId];
      if (!componentNodeId) return;
      const port = providerTarget(compId, 'left');
      const used = handleOf(componentNodeId);
      const targetHandle = port.rail === null && used.has('data-in') ? 'data-in2' : port.handle;
      handleOf(componentNodeId).add(targetHandle);
      edgeSpecs.push({
        id: `varref-${source}-${componentNodeId}`,
        source,
        target: componentNodeId,
        sourceHandle: 'data-out',
        targetHandle,
        label: '',
        marker: 'url(#arrow-ref)',
        color: FLOW_COLORS.ref,
        dash: '5 4',
        opacity: 0.85,
        railY: port.rail,
      });
    });
  });

  Object.entries(apiRel).forEach(([apiId, relation]) => {
    const source = `api-${apiId}`;
    relation.readers.forEach((compId) => {
      const componentNodeId = componentNodeIds[compId];
      if (!componentNodeId) return;
      const key = `data:${componentNodeId}:${source}`;
      if (usedPair.has(key)) return;
      usedPair.add(key);
      const port = providerTarget(compId, 'right');
      handleOf(componentNodeId).add(port.handle);
      edgeSpecs.push({
        id: `apiref-${source}-${componentNodeId}`,
        source,
        target: componentNodeId,
        sourceHandle: 'data-out',
        targetHandle: port.handle,
        label: '',
        marker: 'url(#arrow-ref)',
        color: FLOW_COLORS.apiref,
        dash: '5 4',
        opacity: 0.8,
        railY: port.rail,
      });
    });
  });

  triggers.forEach((trigger, index) => {
    const componentNodeId = componentNodeIds[trigger.comp];
    const target = `api-${trigger.apiId}`;
    if (!componentNodeId) return;
    const used = handleOf(componentNodeId);
    const sourceHandle = isRightmostOfRow[trigger.comp]
      ? used.has('trigger-out')
        ? 'trigger-out2'
        : 'trigger-out'
      : 'trigger-out-t';
    handleOf(componentNodeId).add(sourceHandle);
    edgeSpecs.push({
      id: `trigger-${componentNodeId}-${target}-${index}`,
      source: componentNodeId,
      target,
      sourceHandle,
      targetHandle: 'trigger-in',
      label: `${trigger.kind === 'refresh' ? '刷新' : '调用'} · ${trigger.label}`,
      marker: 'url(#arrow-trigger)',
      color: FLOW_COLORS.trigger,
      width: 1.6,
    });
  });

  // 数据节点 y 优先对齐其数据边的空带，否则取消费/触发组件中心均值
  const dataRailY: Record<string, number> = {};
  const dataAnchor: Record<string, number[]> = {};
  const recordAnchor = (dataId: string, compId: string) => {
    (dataAnchor[dataId] = dataAnchor[dataId] || []).push(componentCenter(compId));
  };

  Object.entries(varRel).forEach(([name, consumers]) =>
    consumers.forEach((compId) => recordAnchor(`var-${name}`, compId)),
  );
  Object.entries(dictRel).forEach(([dictType, consumers]) =>
    consumers.forEach((compId) => recordAnchor(`dict-${dictType}`, compId)),
  );
  Object.entries(apiRel).forEach(([apiId, relation]) => {
    [...(relation.consumers || []), ...(relation.triggers || []), ...(relation.readers || [])].forEach((compId) =>
      recordAnchor(`api-${apiId}`, compId),
    );
  });

  edgeSpecs.forEach((spec) => {
    if (spec.railY != null && dataRailY[spec.source] === undefined) dataRailY[spec.source] = spec.railY;
  });

  variables.forEach((variable) => {
    const name = variable.name as string;
    if (!name) return;
    const id = `var-${name}`;
    const railY = dataRailY[id];
    const anchors = dataAnchor[id];
    const y =
      railY != null
        ? railY - DATA_NODE_HEIGHT * DATA_OUT_OFFSET
        : anchors && anchors.length
          ? anchors.reduce((sum, centerY) => sum + centerY, 0) / anchors.length - DATA_NODE_HEIGHT / 2
          : PAD_TOP;
    nodeById[id] = {
      id,
      type: 'dataSourceNode',
      position: { x: laneXs.variable ?? LEFT_X0, y },
      data: {
        label: name,
        nodeType: 'dataSource',
        sourceType: 'variable',
        icon: DATA_ICONS.variable,
        config: {
          side: 'left',
          varKey: name,
          kindLabel: SOURCE_LABELS.variable,
          defaultValue: variable.defaultValue,
          type: variable.type,
          sourceUrl: `变量 · ${name}`,
        },
      },
    };
  });

  dicts.forEach((dict) => {
    const dictType = dict.dictType as string;
    if (!dictType) return;
    const id = `dict-${dictType}`;
    let status: 'success' | 'loading' | 'error' | 'idle' | undefined;
    const state = dictStates[dictType];
    if (state) status = state.error ? 'error' : state.loading ? 'loading' : 'idle';
    const railY = dataRailY[id];
    const anchors = dataAnchor[id];
    const y =
      railY != null
        ? railY - DATA_NODE_HEIGHT * DATA_OUT_OFFSET
        : anchors && anchors.length
          ? anchors.reduce((sum, centerY) => sum + centerY, 0) / anchors.length - DATA_NODE_HEIGHT / 2
          : PAD_TOP;
    nodeById[id] = {
      id,
      type: 'dataSourceNode',
      position: { x: laneXs.dict ?? LEFT_X0, y },
      data: {
        label: dict.dictTypeName || dictType,
        nodeType: 'dataSource',
        sourceType: 'dict',
        status,
        icon: DATA_ICONS.dict,
        config: {
          side: 'left',
          dictType,
          kindLabel: SOURCE_LABELS.dict,
          sourceUrl: `字典 · ${dictType}`,
        },
      },
    };
  });

  const apiIds = Object.keys(apis);
  if (apiIds.length) {
    const treeRight = componentIds.reduce(
      (maxRight, id) => Math.max(maxRight, (componentPositions[id]?.x ?? 0) + COMPONENT_WIDTH),
      0,
    );
    const API_X = treeRight + CORRIDOR_RIGHT;
    apiIds.forEach((apiId) => {
      const apiDefinition = apis[apiId];
      const sourceType = apiDefinition?.sourceType || 'api';
      const urlLine = apiDefinition?.url
        ? `${apiDefinition?.method ? String(apiDefinition.method).toUpperCase() : 'GET'} ${apiDefinition.url}`
        : sourceType === 'static'
          ? '内置静态数据'
          : '';
      let status: 'success' | 'loading' | 'error' | 'idle' | undefined;
      const state = apiStates[apiId];
      if (state) {
        status = state.error ? 'error' : state.loading ? 'loading' : state.data !== undefined ? 'success' : 'idle';
      }
      const relation = apiRel[apiId];
      const id = `api-${apiId}`;
      const railY = dataRailY[id];
      const anchors = dataAnchor[id];
      const y =
        railY != null
          ? railY - DATA_NODE_HEIGHT * DATA_OUT_OFFSET
          : anchors && anchors.length
            ? anchors.reduce((sum, centerY) => sum + centerY, 0) / anchors.length - DATA_NODE_HEIGHT / 2
            : PAD_TOP;
      nodeById[id] = {
        id,
        type: 'dataSourceNode',
        position: { x: API_X, y },
        data: {
          label: apiDefinition?.name || apiId,
          nodeType: 'dataSource',
          sourceType,
          status,
          icon: DATA_ICONS[sourceType] || DATA_ICON_FALLBACK,
          config: {
            side: 'right',
            apiId,
            name: apiDefinition?.name,
            sourceType,
            kindLabel: SOURCE_LABELS[sourceType] || sourceType,
            urlLine,
            sourceUrl: apiDefinition?.url || urlLine,
            autoLoad: !!apiDefinition?.autoLoad,
            method: apiDefinition?.method,
            needTriggerIn: !!relation?.triggers?.size,
          },
        },
      };
    });
  }

  const columns = new Map<number, string[]>();
  Object.values(nodeById).forEach((node) => {
    const columnIds = columns.get(Math.round(node.position.x)) || [];
    columnIds.push(node.id);
    columns.set(Math.round(node.position.x), columnIds);
  });
  columns.forEach((ids, columnX) => {
    ids.sort((leftId, rightId) => nodeById[leftId].position.y - nodeById[rightId].position.y);
    let previousBottom = -Infinity;
    ids.forEach((id) => {
      const top = Math.max(nodeById[id].position.y, previousBottom + BOX_GAP);
      nodeById[id].position.y = top;
      previousBottom = top + DATA_NODE_HEIGHT;
    });
  });

  const componentNodeObjects = componentIds.map((id) => {
    const element = map[id];
    const componentNodeId = componentNodeIds[id];
    const parent = childSlotOf[id];
    return {
      id: componentNodeId,
      type: 'componentNode' as const,
      position: { ...componentPositions[id] },
      data: {
        label: element?.name || element?.type || id,
        nodeType: 'component' as const,
        icon: componentIconMap[element?.type as string] || COMP_FALLBACK_ICON,
        accent: hasChildren[id] ? CONTAINER_ACCENT : LEAF_ACCENT,
        handles: Array.from(componentHandles[componentNodeId] || []),
        config: {
          id,
          type: element?.type,
          name: element?.name,
          parentId: element?.parentId,
          parentName: parent ? map[parent.parent]?.name || map[parent.parent]?.type || '' : '',
          slot: parent?.slot || '',
          triggers: triggerLabels[id] || [],
        },
      },
    };
  });

  const edges: FlowEdge[] = [];
  const edgeSeen = new Set<string>();
  const labelStyle = { fontSize: '11px', fill: 'var(--foreground-color-secondary)' } as any;

  const addEdge = (edge: FlowEdge) => {
    const key = `${edge.source}->${edge.target}:${edge.sourceHandle || ''}:${edge.targetHandle || ''}`;
    if (edgeSeen.has(key)) return;
    edgeSeen.add(key);
    edges.push(edge);
  };

  componentIds.forEach((parentId) => {
    const componentNodeId = componentNodeIds[parentId];
    (childList[parentId] || []).forEach((kid) => {
      const childComponentNodeId = componentNodeIds[kid.id];
      if (!childComponentNodeId) return;
      addEdge({
        id: `tree-${componentNodeId}-${childComponentNodeId}`,
        source: componentNodeId,
        target: childComponentNodeId,
        sourceHandle: 'tree-out',
        targetHandle: 'tree-in',
        type: 'smoothstep',
        label: kid.slot && kid.slot !== 'default' ? `slot:${kid.slot}` : '',
        labelStyle,
        labelShowBg: true,
        labelBgPadding: [3, 5] as any,
        labelBgBorderRadius: 3,
        style: { stroke: FLOW_COLORS.tree, strokeWidth: 1.4, strokeDasharray: '4 4' },
      });
    });
  });

  const allNodeIds = new Set<string>([...Object.keys(nodeById), ...componentNodeObjects.map((node) => node.id)]);
  edgeSpecs.forEach((spec) => {
    if (!allNodeIds.has(spec.source) || !allNodeIds.has(spec.target)) return;
    addEdge({
      id: spec.id,
      source: spec.source,
      target: spec.target,
      sourceHandle: spec.sourceHandle,
      targetHandle: spec.targetHandle,
      type: 'smoothstep',
      ...(spec.label
        ? {
            label: spec.label,
            labelStyle,
            labelShowBg: true,
            labelBgPadding: [3, 5] as any,
            labelBgBorderRadius: 3,
          }
        : {}),
      markerEnd: spec.marker,
      style: {
        stroke: spec.color,
        strokeWidth: spec.width ?? 1.4,
        ...(spec.dash ? { strokeDasharray: spec.dash } : {}),
        ...(spec.opacity ? { opacity: spec.opacity } : {}),
      },
    });
  });

  return { nodes: [...Object.values(nodeById), ...componentNodeObjects], edges };
}
