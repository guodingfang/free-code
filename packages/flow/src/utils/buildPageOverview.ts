import type { FlowNode, FlowEdge } from '../types';
import { componentIconMap } from '@free-code/icons/componentIconMap';
import { isPropBinding } from '@free-code/types';
import { COMP_PORT_DEFS } from './ports';

/**
 * 整页数据流总览：从「页面快照」纯函数推导出节点 + 连线（不依赖 Pinia / 组件注册表，
 * 调用方（编辑器）在打开时把 pageStore / dataStore 序列化成快照传入）。
 *
 * 语义约定（与真实数据模型一一对应，见 store page.ts / ApiConfig）：
 * - 组件节点：elementsMap 的每个元素（type/name/id），按 elements + slots 嵌套画成树；
 * - 数据节点：变量（variable）、字典（dict）在组件树**左侧**泳道；接口（api/静态/表达式源）
 *   在组件树**右侧**列；
 * - 「数据绑定/引用边」数据→组件；「事件触发边」组件→接口；「表达式引用边」见下方扫描；
 *
 * 布局与防重叠：
 * - 组件树竖向 tidy：父上子下，深度→y；叶按 DFS 占横槽（→x），内部节点居中在子树叶区间上；
 * - 变量/字典泳道在左、接口列在右，各数据节点 y 就近锚定到其消费/触发组件；
 * - **端口走空带原则**：数据进入组件的线，若直接贴组件行行高横穿会切到同排兄弟，就改为先在空带横穿、
 *   再用短竖直桩扎入组件顶/底，横向线段只出现在空带里：
 *   - 同排最外侧组件（最左吃左泳道、最右吃右接口）→ 侧面直连，线只在其外侧空区；
 *   - 最底行叶子：右侧接口 → 树底空带横穿 + `data-in-b` 底边扎入（树底无任何行）；
 *     左侧变量/字典 → 该行行顶空隙横穿 + `data-in-t` 顶边扎入（避免左节点沉入树底空带、
 *     与右侧接口的树底横穿线互相截断）；
 *   - 其余组件 → 所在行上方行隙横穿 + `data-in-t` 顶边扎入。
 *   事件触发同理：同排最右组件用右侧 `trigger-out`，否则顶空隙 `trigger-out-t`。
 *   数据节点自身 y 对齐其连线所在的空带，保证横向线段只出现在空带里。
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

// ============ 常量 ============
const PAD_TOP = 70; // 顶部留白
const X_SLOT = 210; // 组件树叶横槽位（相邻叶的最小水平间距）
const Y_STEP = 120; // 组件树深度纵向步长
const COMP_H = 64; // 组件节点估高
const COMP_W = 196; // 组件节点估宽（锚点/树右缘用）
const DATA_H = 64; // 数据节点估高
const DATA_OUT_OFFSET = 0.3; // 数据节点 data-out 端口沿高度 30% 处（对齐空带用）
const LEFT_X0 = 24; // 最左泳道起点
const LEFT_LANE_GAP = 64; // 左侧两泳道净空
const CORRIDOR_L = 120; // 左泳道 → 组件树净空
const CORRIDOR_R = 140; // 组件树 → 右接口列净空
const UNDER_STEP = 72; // 底空带内不同数据线的纵向步长（= 节点高差，保证节点框不重叠）
const TOP_GAP_BASE = 8; // 行间空隙内线距上行的起始间距
const BOX_GAP = 8; // 数据节点框最小纵向间隔
const COMP_FALLBACK_ICON = 'lucide:blocks';
const CONTAINER_ACCENT = '#7c3aed';
const LEAF_ACCENT = '#0ea5e9';

/** 数据源 sourceType → lucide 图标 */
const DATA_ICONS: Record<string, string> = {
  api: 'lucide:database',
  static: 'lucide:database',
  database: 'lucide:database',
  expression: 'lucide:braces',
  dict: 'lucide:book-open',
  variable: 'lucide:braces',
};
const DATA_ICON_FALLBACK = 'lucide:database';

/** 数据源 sourceType → 中文类别（节点副标题展示） */
const SOURCE_LABELS: Record<string, string> = {
  api: '接口',
  database: '数据库',
  static: '静态数据',
  expression: '表达式',
  dict: '字典',
  variable: '变量',
};

// ============ 绑定解析 ============

interface BindInfo {
  apiId?: string;
  dictType?: string;
  sourceField?: string;
  transforms?: any[];
}

/** 兼容 modern ApiRef(config.api: {apiId/sourceField/transforms/dictType}) 与旧 config.api/api 的 {id/sourceType/source/sourceField} */
function readBind(comp: any): BindInfo | null {
  const cfgApi = comp?.config?.api;
  if (cfgApi && typeof cfgApi === 'object') {
    if (typeof cfgApi.apiId === 'string' && cfgApi.apiId) {
      return { apiId: cfgApi.apiId, sourceField: cfgApi.sourceField || '', transforms: cfgApi.transforms };
    }
    if (typeof cfgApi.dictType === 'string' && cfgApi.dictType) return { dictType: cfgApi.dictType };
    if (typeof cfgApi.id === 'string' && cfgApi.id) {
      return { apiId: cfgApi.id, sourceField: cfgApi.sourceField || cfgApi.source || '' };
    }
  }
  const topApi = comp?.api;
  if (topApi && typeof topApi === 'object' && typeof topApi.id === 'string' && topApi.id) {
    return { apiId: topApi.id, sourceField: topApi.sourceField || '' };
  }
  return null;
}

/** 递归收集字符串，用于表达式引用扫描 */
function collectText(o: any): string {
  if (o == null) return '';
  if (typeof o === 'string') return o;
  try {
    return JSON.stringify(o);
  } catch {
    return '';
  }
}

// ============ 主函数 ============
export function buildPageOverview(source: PageOverviewSource = {}): PageOverviewResult {
  const map = source.elementsMap || {};
  const apis = source.apis || {};
  const dicts = source.dicts || [];
  const variables = source.variables || [];
  const apiStates = source.apiStates || {};
  const dictStates = source.dictStates || {};

  const apiKeys = new Set(Object.keys(apis));
  const dictKeys = new Set(dicts.map((d) => d.dictType).filter(Boolean) as string[]);
  const varNames = new Set(variables.map((v) => v.name).filter(Boolean) as string[]);

  // ---- 1) 组件树：children + 父子插槽关系 ----
  const childList: Record<string, Array<{ id: string; slot: string | null }>> = {};
  const childSlotOf: Record<string, { parent: string; slot: string | null }> = {};
  const registerNode = (item: any) => {
    if (!item || typeof item.id !== 'string' || childList[item.id]) return;
    const kids: Array<{ id: string; slot: string | null }> = [];
    (Array.isArray(item.elements) ? item.elements : []).forEach((c: any) => {
      if (c && typeof c.id === 'string') kids.push({ id: c.id, slot: null });
    });
    (Array.isArray(item.slots) ? item.slots : []).forEach((s: any) => {
      if (!s || !Array.isArray(s.elements)) return;
      const slotName = typeof s.name === 'string' ? s.name : null;
      s.elements.forEach((c: any) => {
        if (c && typeof c.id === 'string') kids.push({ id: c.id, slot: slotName });
      });
    });
    childList[item.id] = kids;
    kids.forEach((k) => {
      childSlotOf[k.id] = { parent: item.id, slot: k.slot };
    });
  };
  Object.values(map).forEach(registerNode);
  (source.elements || []).forEach(registerNode);

  const hasEl = (id: string) => !!map[id];

  const roots: string[] = [];
  (source.elements || []).forEach((e) => {
    if (hasEl(e.id) && !roots.includes(e.id)) roots.push(e.id);
  });
  if (!roots.length) {
    const childRefs = new Set<string>();
    Object.keys(childList).forEach((p) => childList[p].forEach((c) => childRefs.add(c.id)));
    Object.keys(map).forEach((id) => {
      if (!childRefs.has(id)) roots.push(id);
    });
  }

  // 左侧泳道按「实际存在的数据类别」动态占位
  const laneXs: { variable?: number; dict?: number } = {};
  let laneCursor = LEFT_X0;
  if (variables.length) {
    laneXs.variable = laneCursor;
    laneCursor += COMP_W + LEFT_LANE_GAP;
  }
  if (dicts.length) {
    laneXs.dict = laneCursor;
    laneCursor += COMP_W + LEFT_LANE_GAP;
  }
  const hasLeftLane = variables.length > 0 || dicts.length > 0;
  const TREE_X0 = hasLeftLane ? laneCursor + (CORRIDOR_L - LEFT_LANE_GAP) : 48;

  // ---- 2) 竖向 tidy 布局 ----
  const compPos: Record<string, { x: number; y: number }> = {};
  const hasChildren: Record<string, boolean> = {};
  const reachable = new Set<string>();
  let leafCursor = 0;
  const place = (id: string, depth: number): { lo: number; hi: number } => {
    reachable.add(id);
    const kids = (childList[id] || []).map((k) => k.id).filter(hasEl);
    hasChildren[id] = kids.length > 0;
    if (!kids.length) {
      const slot = leafCursor;
      leafCursor += 1;
      compPos[id] = { x: TREE_X0 + slot * X_SLOT, y: PAD_TOP + depth * Y_STEP };
      return { lo: slot, hi: slot };
    }
    let lo = Infinity;
    let hi = -Infinity;
    kids.forEach((k) => {
      const r = place(k, depth + 1);
      if (r.lo < lo) lo = r.lo;
      if (r.hi > hi) hi = r.hi;
    });
    compPos[id] = { x: TREE_X0 + ((lo + hi) / 2) * X_SLOT, y: PAD_TOP + depth * Y_STEP };
    return { lo, hi };
  };
  roots.forEach((r) => place(r, 0));
  const compIds = Array.from(reachable);
  const compCenter = (id: string) => (compPos[id]?.y ?? PAD_TOP) + COMP_H / 2;

  // ---- 3) 行关系：判断「同排最左/最右」与「最底行叶子」→ 决定端口 ----
  const rowYOf = new Map<number, string[]>();
  compIds.forEach((id) => {
    const y = compPos[id]?.y ?? PAD_TOP;
    const arr = rowYOf.get(y) || [];
    arr.push(id);
    rowYOf.set(y, arr);
  });
  const rowTops = Array.from(rowYOf.keys());
  const maxRowTop = Math.max(...rowTops);
  const isLeftmostOfRow: Record<string, boolean> = {};
  const isRightmostOfRow: Record<string, boolean> = {};
  rowYOf.forEach((ids) => {
    const sorted = [...ids].sort((a, b) => compPos[a].x - compPos[b].x);
    sorted.forEach((id, i) => {
      isLeftmostOfRow[id] = i === 0;
      isRightmostOfRow[id] = i === sorted.length - 1;
    });
  });
  const rowAboveBottom = (ry: number): number | null => {
    let m = -Infinity;
    rowTops.forEach((r) => {
      if (r < ry) m = Math.max(m, r + COMP_H);
    });
    return m === -Infinity ? null : m;
  };

  // 空带分配器
  const underCount = { n: 0 };
  const underRailY = () => maxRowTop + COMP_H + 12 + underCount.n++ * UNDER_STEP;
  const topGapCounts = new Map<number, number>();
  const topGapRailY = (ry: number): number => {
    const above = rowAboveBottom(ry);
    const i = topGapCounts.get(ry) || 0;
    topGapCounts.set(ry, i + 1);
    const base = above === null ? ry - 40 : above;
    return Math.min(base + TOP_GAP_BASE + i * 16, ry - 6);
  };

  // ---- 4) 扫描组件关系（绑定 / 触发 / 表达式引用） ----
  interface TriggerDesc {
    comp: string;
    apiId: string;
    label: string;
    kind: 'call' | 'refresh';
  }
  const bindDescs: Array<{ comp: string; apiId?: string; dictType?: string; sourceField: string }> = [];
  const triggerDescs: TriggerDesc[] = [];
  const triggerLabels: Record<string, string[]> = {};
  const apiRel: Record<string, { consumers: Set<string>; triggers: Set<string>; readers: Set<string> }> = {};
  const dictRel: Record<string, Set<string>> = {};
  const varRel: Record<string, Set<string>> = {};

  const relApi = (apiId: string) =>
    (apiRel[apiId] = apiRel[apiId] || { consumers: new Set(), triggers: new Set(), readers: new Set() });

  compIds.forEach((id) => {
    const m = map[id];
    if (!m) return;

    const bi = readBind(m);
    if (bi?.apiId && apiKeys.has(bi.apiId)) {
      relApi(bi.apiId).consumers.add(id);
      bindDescs.push({ comp: id, apiId: bi.apiId, sourceField: bi.sourceField || '' });
    } else if (bi?.dictType && dictKeys.has(bi.dictType)) {
      (dictRel[bi.dictType] = dictRel[bi.dictType] || new Set()).add(id);
      bindDescs.push({ comp: id, dictType: bi.dictType, sourceField: '' });
    }

    const events = Array.isArray(m?.config?.events) ? m.config.events : [];
    events.forEach((evt: any) => {
      const evtLabel = evt?.nickName || evt?.eventName || '事件';
      (Array.isArray(evt?.actions) ? evt.actions : []).forEach((a: any) => {
        const apiId = a?.params?.apiId;
        if (!apiId || !apiKeys.has(apiId)) return;
        if (a?.type === 'callApi' || a?.type === 'refresh') {
          relApi(apiId).triggers.add(id);
          triggerDescs.push({ comp: id, apiId, label: evtLabel, kind: a.type === 'refresh' ? 'refresh' : 'call' });
          if (!triggerLabels[id]) triggerLabels[id] = [];
          if (!triggerLabels[id].includes(evtLabel)) triggerLabels[id].push(evtLabel);
        }
      });
    });

    const parts = [m?.config?.props, m?.config?.events, m?.config?.api, m?.config?.source, m?.api].filter(
      (x) => x !== undefined && x !== null,
    );
    const text = parts.map(collectText).join('|');

    // 变量引用扫描 —— 运行时/作者侧存在三种互不等价的写法，这里全部收录：
    // 1) 表达式点号 {{ vars.name }}（ASCII 名）；2) 表达式下标 {{ vars["中文名"] }} /
    //    {{ vars['中文名'] }}（中文/特殊字符名，见 EventActionDialog 的 varExpr 生成规则）；
    // 3) 表单项「字段名 = 页面变量」的两向绑定约定（FormItem props.formItem.name ↔ vars[name]，
    //    见 useFieldValue）——无文本标记，只能按 props.formItem.name 归属。
    const collectVarRef = (name: string | undefined) => {
      if (name && varNames.has(name)) (varRel[name] = varRel[name] || new Set()).add(id);
    };
    // 纯 ASCII 名用点号，其余（中文/空格等）作者侧生成括号下标，两种形态都匹配
    for (const vm of text.matchAll(/vars\.([A-Za-z0-9_$]+)|vars\s*\[\s*(['"])(.*?)\2\s*\]/g)) {
      collectVarRef(vm[1] || vm[3]);
    }
    const fieldName = m?.config?.props?.formItem?.name;
    if (typeof fieldName === 'string') collectVarRef(fieldName);

    for (const am of text.matchAll(/apis\.([A-Za-z0-9_$-]+)|apis\s*\[\s*(['"])(.*?)\2\s*\]/g)) {
      const apiId = am[1] || am[3];
      if (!apiKeys.has(apiId)) continue;
      if (!bindDescs.some((b) => b.comp === id && b.apiId === apiId)) relApi(apiId).readers.add(id);
    }

    // PropBinding 描述符（props 内 { __bind: 'var'|'dict'|'api' }，可嵌套如 formWrap.options）：
    // 绑定编辑器写入的形态，纯文本扫描覆盖不到，需深扫。
    const walkPropBinding = (value: any) => {
      if (isPropBinding(value)) {
        if (value.__bind === 'var') collectVarRef(value.varKey);
        else if (value.__bind === 'dict' && typeof value.dictType === 'string' && dictKeys.has(value.dictType)) {
          const dt = value.dictType;
          if (!bindDescs.some((b) => b.comp === id && b.dictType === dt)) {
            (dictRel[dt] = dictRel[dt] || new Set()).add(id);
            bindDescs.push({ comp: id, dictType: dt, sourceField: '' });
          }
        } else if (value.__bind === 'api' && typeof value.apiId === 'string' && apiKeys.has(value.apiId)) {
          const aid = value.apiId;
          if (!bindDescs.some((b) => b.comp === id && b.apiId === aid)) relApi(aid).readers.add(id);
        }
        return;
      }
      if (Array.isArray(value)) value.forEach(walkPropBinding);
      else if (value && typeof value === 'object') Object.values(value).forEach(walkPropBinding);
    };
    if (m?.config?.props) walkPropBinding(m.config.props);
  });

  // ---- 5) 为每条数据进入边定「端口 + 空带」 ----
  // 返回目标端口与「源数据节点应把 data-out 端口对齐到的空带 y」（null → 普通就近对齐）
  // 端口取向约定（防重叠核心）：
  //   - 最外侧组件（同排最左吃左、同排最右吃右）→ 侧面直连，不走横带；
  //   - 最底行叶子：
  //       右侧接口 → 树底空带横穿，`data-in-b` 底边扎入（树底下方无任何行，绝对干净）；
  //       左侧变量/字典 → 该行行顶空隙横穿 `data-in-t`（避免左侧节点被压到树底空带、
  //       与右侧接口的树底横穿线互相截断）；
  //   - 其余组件 → 所在行上方空隙横穿，`data-in-t` 顶边扎入。
  const providerTarget = (compId: string, fromSide: 'left' | 'right') => {
    const isDeepestLeaf = !hasChildren[compId] && (compPos[compId]?.y ?? 0) === maxRowTop;
    const outsideFree = fromSide === 'left' ? isLeftmostOfRow[compId] || false : isRightmostOfRow[compId] || false;
    if (outsideFree) {
      return { handle: fromSide === 'left' ? 'data-in' : 'data-in-r', rail: null };
    }
    if (isDeepestLeaf) {
      if (fromSide === 'right') return { handle: 'data-in-b', rail: underRailY() };
      return { handle: 'data-in-t', rail: topGapRailY(compPos[compId].y) };
    }
    return { handle: 'data-in-t', rail: topGapRailY(compPos[compId].y) };
  };

  const compNodeIds: Record<string, string> = {};
  compIds.forEach((id) => {
    compNodeIds[id] = `comp-${id}`;
  });
  const compHandles: Record<string, Set<string>> = {};
  const handleOf = (cid: string) => (compHandles[cid] = compHandles[cid] || new Set());
  compIds.forEach((id) => {
    const cid = compNodeIds[id];
    if (childSlotOf[id]) handleOf(cid).add('tree-in');
    if (hasChildren[id]) handleOf(cid).add('tree-out');
  });

  const nodeById: Record<string, FlowNode> = {}; // 数据源节点（var/dict/api）池，声明靠前以便构建边时查源节点存在性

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
    /** 源数据节点 data-out 要对齐的空带 y（rail 模式） */
    railY?: number | null;
  }
  const edgeSpecs: EdgeSpec[] = [];
  const usedPair = new Set<string>();

  // 数据绑定边（dict 从左泳道 / api 从右接口列）；源节点仅当键在 apiKeys/dictKeys 内才产生关系，
  // 而对应 var/dict/api 数据节点在第 6 节统一创建，故这里不做 nodeById 存在性检查（此时尚未填充）。
  bindDescs.forEach((b, i) => {
    const source = b.apiId ? `api-${b.apiId}` : b.dictType ? `dict-${b.dictType}` : '';
    if (!source) return;
    const cid = compNodeIds[b.comp];
    if (!cid) return;
    if (b.dictType) {
      const t = providerTarget(b.comp, 'left');
      const used = handleOf(cid);
      // 同排最左组件可左侧直连；data-in 已用（如还读了变量）则走 data-in2
      const targetHandle = t.rail === null && used.has('data-in') ? 'data-in2' : t.handle;
      handleOf(cid).add(targetHandle);
      edgeSpecs.push({
        id: `bind-${source}-${cid}-${i}`,
        source,
        target: cid,
        sourceHandle: 'data-out',
        targetHandle,
        label: b.sourceField || '',
        marker: 'url(#arrow-data)',
        color: '#409eff',
        width: 1.6,
        railY: t.rail,
      });
    } else if (b.apiId) {
      const key = `data:${cid}:${source}`;
      if (usedPair.has(key)) return;
      usedPair.add(key);
      const t = providerTarget(b.comp, 'right');
      handleOf(cid).add(t.handle);
      edgeSpecs.push({
        id: `bind-${source}-${cid}-${i}`,
        source,
        target: cid,
        sourceHandle: 'data-out',
        targetHandle: t.handle,
        label: b.sourceField || '',
        marker: 'url(#arrow-data)',
        color: '#409eff',
        width: 1.6,
        railY: t.rail,
      });
    }
  });

  // 表达式引用变量 → 组件（变量在左泳道）
  Object.entries(varRel).forEach(([name, comps]) => {
    const source = `var-${name}`;
    comps.forEach((c) => {
      const cid = compNodeIds[c];
      if (!cid) return;
      const t = providerTarget(c, 'left');
      const used = handleOf(cid);
      const targetHandle = t.rail === null && used.has('data-in') ? 'data-in2' : t.handle;
      handleOf(cid).add(targetHandle);
      edgeSpecs.push({
        id: `varref-${source}-${cid}`,
        source,
        target: cid,
        sourceHandle: 'data-out',
        targetHandle,
        label: '',
        marker: 'url(#arrow-ref)',
        color: '#13c2c2',
        dash: '5 4',
        opacity: 0.85,
        railY: t.rail,
      });
    });
  });

  // 表达式上下文读取接口（未显式绑定的组件）
  Object.entries(apiRel).forEach(([apiId, rel]) => {
    const source = `api-${apiId}`;
    rel.readers.forEach((c) => {
      const cid = compNodeIds[c];
      if (!cid) return;
      const key = `data:${cid}:${source}`;
      if (usedPair.has(key)) return;
      usedPair.add(key);
      const t = providerTarget(c, 'right');
      handleOf(cid).add(t.handle);
      edgeSpecs.push({
        id: `apiref-${source}-${cid}`,
        source,
        target: cid,
        sourceHandle: 'data-out',
        targetHandle: t.handle,
        label: '',
        marker: 'url(#arrow-ref)',
        color: '#9b59b6',
        dash: '5 4',
        opacity: 0.8,
        railY: t.rail,
      });
    });
  });

  // 事件触发（组件 → 右侧接口）：同排最右 → 右侧 trigger-out，否则走顶空隙
  triggerDescs.forEach((t, i) => {
    const cid = compNodeIds[t.comp];
    const target = `api-${t.apiId}`;
    if (!cid) return;
    const used = handleOf(cid);
    const sourceHandle = isRightmostOfRow[t.comp]
      ? used.has('trigger-out')
        ? 'trigger-out2'
        : 'trigger-out'
      : 'trigger-out-t';
    handleOf(cid).add(sourceHandle);
    edgeSpecs.push({
      id: `trigger-${cid}-${target}-${i}`,
      source: cid,
      target,
      sourceHandle,
      targetHandle: 'trigger-in',
      label: `${t.kind === 'refresh' ? '刷新' : '调用'} · ${t.label}`,
      marker: 'url(#arrow-trigger)',
      color: '#e6a23c',
      width: 1.6,
    });
  });

  // ---- 6) 数据节点定位：数据节点 y 对齐其数据边的空带（或就近锚点） ----

  // 记录每个数据源节点希望占用的空带 y（首个 rail 边），以及 fallback 锚点
  const dataRailY: Record<string, number> = {};
  const dataAnchor: Record<string, number[]> = {}; // 各数据节点的「就近锚点」候选（消费/触发组件中心）
  const recordAnchor = (dataId: string, compId: string) => {
    (dataAnchor[dataId] = dataAnchor[dataId] || []).push(compCenter(compId));
  };

  // 变量/字典（左泳道）与接口（右列）的关系成员 → 锚点
  Object.entries(varRel).forEach(([name, comps]) => comps.forEach((c) => recordAnchor(`var-${name}`, c)));
  Object.entries(dictRel).forEach(([dt, comps]) => comps.forEach((c) => recordAnchor(`dict-${dt}`, c)));
  Object.entries(apiRel).forEach(([apiId, rel]) => {
    [...(rel.consumers || []), ...(rel.triggers || []), ...(rel.readers || [])].forEach((c) =>
      recordAnchor(`api-${apiId}`, c),
    );
  });

  edgeSpecs.forEach((sp) => {
    if (sp.railY != null && dataRailY[sp.source] === undefined) dataRailY[sp.source] = sp.railY;
  });

  // 变量泳道节点
  variables.forEach((v) => {
    const name = v.name as string;
    if (!name) return;
    const id = `var-${name}`;
    const railY = dataRailY[id];
    const anchors = dataAnchor[id];
    const y =
      railY != null
        ? railY - DATA_H * DATA_OUT_OFFSET
        : anchors && anchors.length
          ? anchors.reduce((a, b) => a + b, 0) / anchors.length - DATA_H / 2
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
          defaultValue: v.defaultValue,
          type: v.type,
          sourceUrl: `变量 · ${name}`,
        },
      },
    };
  });

  // 字典泳道节点
  dicts.forEach((d) => {
    const dictType = d.dictType as string;
    if (!dictType) return;
    const id = `dict-${dictType}`;
    let status: 'success' | 'loading' | 'error' | 'idle' | undefined;
    const st = dictStates[dictType];
    if (st) status = st.error ? 'error' : st.loading ? 'loading' : 'idle';
    const railY = dataRailY[id];
    const anchors = dataAnchor[id];
    const y =
      railY != null
        ? railY - DATA_H * DATA_OUT_OFFSET
        : anchors && anchors.length
          ? anchors.reduce((a, b) => a + b, 0) / anchors.length - DATA_H / 2
          : PAD_TOP;
    nodeById[id] = {
      id,
      type: 'dataSourceNode',
      position: { x: laneXs.dict ?? LEFT_X0, y },
      data: {
        label: d.dictTypeName || dictType,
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

  // 接口列节点
  const apiIds = Object.keys(apis);
  if (apiIds.length) {
    const treeRight = compIds.reduce((m, id) => Math.max(m, (compPos[id]?.x ?? 0) + COMP_W), 0);
    const API_X = treeRight + CORRIDOR_R;
    apiIds.forEach((apiId) => {
      const def = apis[apiId];
      const sourceType = def?.sourceType || 'api';
      const urlLine = def?.url
        ? `${def?.method ? String(def.method).toUpperCase() : 'GET'} ${def.url}`
        : sourceType === 'static'
          ? '内置静态数据'
          : '';
      let status: 'success' | 'loading' | 'error' | 'idle' | undefined;
      const st = apiStates[apiId];
      if (st) {
        status = st.error ? 'error' : st.loading ? 'loading' : st.data !== undefined ? 'success' : 'idle';
      }
      const rel = apiRel[apiId];
      const id = `api-${apiId}`;
      const railY = dataRailY[id];
      const anchors = dataAnchor[id];
      const y =
        railY != null
          ? railY - DATA_H * DATA_OUT_OFFSET
          : anchors && anchors.length
            ? anchors.reduce((a, b) => a + b, 0) / anchors.length - DATA_H / 2
            : PAD_TOP;
      nodeById[id] = {
        id,
        type: 'dataSourceNode',
        position: { x: API_X, y },
        data: {
          label: def?.name || apiId,
          nodeType: 'dataSource',
          sourceType,
          status,
          icon: DATA_ICONS[sourceType] || DATA_ICON_FALLBACK,
          config: {
            side: 'right',
            apiId,
            name: def?.name,
            sourceType,
            kindLabel: SOURCE_LABELS[sourceType] || sourceType,
            urlLine,
            sourceUrl: def?.url || urlLine,
            autoLoad: !!def?.autoLoad,
            method: def?.method,
            needTriggerIn: !!rel?.triggers?.size,
          },
        },
      };
    });
  }

  // 同列数据节点最终保距（rail 之间已步进；此项兜底防贴边）
  const columns = new Map<number, string[]>();
  Object.values(nodeById).forEach((n) => {
    const arr = columns.get(Math.round(n.position.x)) || [];
    arr.push(n.id);
    columns.set(Math.round(n.position.x), arr);
  });
  columns.forEach((ids, x) => {
    ids.sort((a, b) => nodeById[a].position.y - nodeById[b].position.y);
    let prevBottom = -Infinity;
    ids.forEach((id) => {
      const top = Math.max(nodeById[id].position.y, prevBottom + BOX_GAP);
      nodeById[id].position.y = top;
      prevBottom = top + DATA_H;
    });
  });

  // ---- 7) 组件节点 ----
  const compNodeObjs = compIds.map((id) => {
    const m = map[id];
    const cid = compNodeIds[id];
    const parent = childSlotOf[id];
    return {
      id: cid,
      type: 'componentNode' as const,
      position: { ...compPos[id] },
      data: {
        label: m?.name || m?.type || id,
        nodeType: 'component' as const,
        icon: componentIconMap[m?.type as string] || COMP_FALLBACK_ICON,
        accent: hasChildren[id] ? CONTAINER_ACCENT : LEAF_ACCENT,
        handles: Array.from(compHandles[cid] || []),
        config: {
          id,
          type: m?.type,
          name: m?.name,
          parentId: m?.parentId,
          parentName: parent ? map[parent.parent]?.name || map[parent.parent]?.type || '' : '',
          slot: parent?.slot || '',
          triggers: triggerLabels[id] || [],
        },
      },
    };
  });

  // ---- 8) 连线 ----
  const edges: FlowEdge[] = [];
  const edgeSeen = new Set<string>();
  const labelStyle = { fontSize: '11px', fill: 'var(--el-text-color-primary)' } as any;

  const addEdge = (e: FlowEdge) => {
    const key = `${e.source}->${e.target}:${e.sourceHandle || ''}:${e.targetHandle || ''}`;
    if (edgeSeen.has(key)) return;
    edgeSeen.add(key);
    edges.push(e);
  };

  // 组件树（父→子，父底 → 子顶）
  compIds.forEach((parentId) => {
    const cid = compNodeIds[parentId];
    (childList[parentId] || []).forEach((k) => {
      const childCid = compNodeIds[k.id];
      if (!childCid) return;
      addEdge({
        id: `tree-${cid}-${childCid}`,
        source: cid,
        target: childCid,
        sourceHandle: 'tree-out',
        targetHandle: 'tree-in',
        type: 'smoothstep',
        label: k.slot && k.slot !== 'default' ? `slot:${k.slot}` : '',
        labelStyle,
        labelShowBg: true,
        labelBgPadding: [3, 5] as any,
        labelBgBorderRadius: 3,
        style: { stroke: '#c0c4cc', strokeWidth: 1.4, strokeDasharray: '4 4' },
      });
    });
  });

  const allNodeIds = new Set<string>([...Object.keys(nodeById), ...compNodeObjs.map((n) => n.id)]);
  edgeSpecs.forEach((sp) => {
    // 源/目标可能是数据节点(api/var/dict)也可能是组件节点（trigger 边的源是组件）
    if (!allNodeIds.has(sp.source) || !allNodeIds.has(sp.target)) return;
    addEdge({
      id: sp.id,
      source: sp.source,
      target: sp.target,
      sourceHandle: sp.sourceHandle,
      targetHandle: sp.targetHandle,
      type: 'smoothstep',
      ...(sp.label
        ? {
            label: sp.label,
            labelStyle,
            labelShowBg: true,
            labelBgPadding: [3, 5] as any,
            labelBgBorderRadius: 3,
          }
        : {}),
      markerEnd: sp.marker,
      style: {
        stroke: sp.color,
        strokeWidth: sp.width ?? 1.4,
        ...(sp.dash ? { strokeDasharray: sp.dash } : {}),
        ...(sp.opacity ? { opacity: sp.opacity } : {}),
      },
    });
  });

  return { nodes: [...Object.values(nodeById), ...compNodeObjs], edges };
}
