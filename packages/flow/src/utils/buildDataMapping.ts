import type { FlowNode, FlowEdge, FieldMapping, MappingTarget, FlowNodeData } from '../types';
import { buildPageOverview, type PageOverviewSource } from './buildPageOverview';
import { contractCandidatesOf, scanConsumedPoints } from '@free-code/contract';

/**
 * data-mapping 建图（字段级数据映射）：
 * 先在 page-overview 基础上得到同一套节点布局与 coarse 边（组件树 / 接口列 / 变量·字典泳道），
 * 再把每条 api→组件 的粗绑定边，按组件的结构化消费槽位展开成**字段级连边**：
 *   - 槽位来源：scanConsumedPoints（TablePro columns[i].field / rowKey、ChartPro xField / grids[].series[].field）；
 *   - 每条字段边从接口节点 data-out 扇出到组件**底部**一排手柄（结构化组件都是叶子，底部无树边占用）；
 *   - 字段是否命中该 api 的样例/契约键决定 resolved（命中实线蓝，未命中红虚线告警；无样例保守视为命中）；
 *   - 被展开的组件移除 coarse 边（避免粗细重复），无结构化消费的组件保留原 coarse 边（sourceField 兜底）。
 *
 * 纯函数：输入页面快照，输出可在 FlowEditorDialog 直接渲染的图数据。
 */

// 字段映射连边语义色（与 bind-#409eff 呼应；未命中用告警红）
const MAP_OK = '#409eff';
const MAP_MISS = '#f56c6c';
const labelStyle = { fontSize: '11px', fill: 'var(--el-text-color-primary)' };

export interface DataMappingResult {
  nodes: FlowNode[];
  edges: FlowEdge[];
  /** apiId → 可从样例推断出的候选源字段（供面板「源字段」下拉） */
  apiFields: Record<string, string[]>;
}

export function buildDataMapping(source: PageOverviewSource = {}): DataMappingResult {
  const base = buildPageOverview(source);
  const map = source.elementsMap || {};
  const apis = source.apis || {};
  const apiStates = source.apiStates || {};

  const compNodes: FlowNode[] = [];
  const compNodeById: Record<string, FlowNode> = {};
  base.nodes.forEach((n) => {
    if (n.type === 'componentNode') {
      compNodes.push(n);
      compNodeById[n.id] = n;
    }
  });
  const dataNodes = base.nodes.filter((n) => n.type !== 'componentNode');

  // ---- 1) 每条 coarse bind 边 → (组件 → api) 主绑定 ----
  const bindByComp = new Map<string, { edgeId: string; apiId: string; sourceField: string }>();
  base.edges.forEach((e) => {
    const id = String(e.id || '');
    if (!id.startsWith('bind-')) return;
    const src = String(e.source);
    if (!src.startsWith('api-')) return; // dict 绑定保持 coarse，不做字段级展开
    const apiId = src.slice(4);
    const elId = compNodeById[e.target]?.data?.config?.id as string | undefined;
    if (!elId || bindByComp.has(elId)) return;
    bindByComp.set(elId, { edgeId: id, apiId, sourceField: String(e.label ?? '') });
  });

  // ---- 2) 结构化组件的字段级槽位展开（含 handle 错位 & resolved） ----
  const apiFields: Record<string, string[]> = {};
  const candidatesOf = (apiId: string): string[] => {
    if (!apiFields[apiId]) apiFields[apiId] = contractCandidatesOf(apis[apiId], apiStates[apiId]?.data);
    return apiFields[apiId];
  };

  /** compElId → 底部展开的字段手柄集合 */
  const expanded = new Map<
    string,
    Array<{
      handleId: string;
      offsetPct: string;
      field: string;
      slotKey: string;
      slotLabel: string;
      target: FieldMapping['target'];
      resolved: boolean;
    }>
  >();

  bindByComp.forEach((b, elId) => {
    const cnode = compNodeById[`comp-${elId}`];
    const el = map[elId];
    if (!cnode) return;
    const targets = scanConsumedPoints(el);
    const apiName = apis[b.apiId]?.name || b.apiId;
    // 无论是否展开都挂组件级数据源信息，供面板展示
    const prevData: FlowNodeData = cnode.data ?? { label: '', nodeType: 'component' };
    cnode.data = {
      ...prevData,
      config: {
        ...(prevData.config || {}),
        apiInfo: { apiId: b.apiId, apiName, sourceField: b.sourceField, structured: targets.length > 0 },
      },
    };
    if (!targets.length) return; // 保留 coarse 边
    const keys = candidatesOf(b.apiId);
    const spots = targets.map((t, i) => {
      const n = targets.length;
      const pct = n === 1 ? 50 : Math.round((6 + (i * (94 - 6)) / (n - 1)) * 100) / 100;
      const slug = t.slotKey.replace(/[^A-Za-z0-9_-]/g, '_');
      const target: MappingTarget = { kind: 'literalKey', propPath: t.propPath };
      return {
        handleId: `map-${elId}-${slug}`,
        offsetPct: `${pct}%`,
        field: t.field,
        slotKey: t.slotKey,
        slotLabel: t.slotLabel,
        target,
        resolved: keys.length === 0 ? true : keys.includes(t.field),
      };
    });
    expanded.set(elId, spots);
  });

  // ---- 3) 组件节点补上底部字段手柄 ----
  compNodes.forEach((c) => {
    const elId = c.data?.config?.id as string | undefined;
    const spots = elId ? expanded.get(elId) : undefined;
    if (!spots?.length) return;
    const prevComp: FlowNodeData = c.data ?? { label: '', nodeType: 'component' };
    c.data = {
      ...prevComp,
      handleSpots: spots.map((s) => ({
        id: s.handleId,
        side: 'bottom',
        offsetPct: s.offsetPct,
        color: s.resolved ? MAP_OK : MAP_MISS,
      })),
    };
  });

  // ---- 4) 连线：剔除被展开组件的 coarse 边，加入字段级边 ----
  const dropCoarse = new Set<string>();
  expanded.forEach((_, elId) => {
    const b = bindByComp.get(elId);
    if (b) dropCoarse.add(b.edgeId);
  });
  const keptEdges = base.edges.filter((e) => !dropCoarse.has(e.id));

  const mappingEdges: FlowEdge[] = [];
  expanded.forEach((spots, elId) => {
    const b = bindByComp.get(elId)!;
    const source = `api-${b.apiId}`;
    const target = `comp-${elId}`;
    spots.forEach((s) => {
      const mapping: FieldMapping = {
        apiId: b.apiId,
        compId: elId,
        field: s.field,
        target: s.target,
        slotKey: s.slotKey,
        slotLabel: s.slotLabel,
        resolved: s.resolved,
      };
      mappingEdges.push({
        id: `map-${source}-${target}-${s.slotKey.replace(/[^A-Za-z0-9_-]/g, '_')}`,
        source,
        target,
        sourceHandle: 'data-out',
        targetHandle: s.handleId,
        type: 'smoothstep',
        label: s.field,
        labelShowBg: true,
        labelStyle,
        markerEnd: s.resolved ? 'url(#arrow-data)' : 'url(#arrow-miss)',
        data: { mapping },
        style: s.resolved
          ? { stroke: MAP_OK, strokeWidth: 1.2 }
          : { stroke: MAP_MISS, strokeWidth: 1.2, strokeDasharray: '5 4' },
      });
    });
  });

  return {
    nodes: [...dataNodes, ...compNodes],
    edges: [...keptEdges, ...mappingEdges],
    apiFields,
  };
}
