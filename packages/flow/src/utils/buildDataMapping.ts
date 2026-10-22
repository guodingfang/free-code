import type { FlowNode, FlowEdge, FieldMapping, MappingTarget, FlowNodeData } from '../types';
import { buildPageOverview, type PageOverviewSource } from './buildPageOverview';
import { contractCandidatesOf, scanConsumedPoints } from '@free-code/contract';
import { FLOW_COLORS } from './flowColors';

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

// 字段映射连边语义色（与数据绑定边同色；未命中用告警红）
const MAP_OK = FLOW_COLORS.primary;
const MAP_MISS = FLOW_COLORS.danger;
const labelStyle = { fontSize: '11px', fill: 'var(--foreground-color-secondary)' };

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

  const componentNodes: FlowNode[] = [];
  const componentNodeById: Record<string, FlowNode> = {};
  base.nodes.forEach((node) => {
    if (node.type === 'componentNode') {
      componentNodes.push(node);
      componentNodeById[node.id] = node;
    }
  });
  const dataNodes = base.nodes.filter((node) => node.type !== 'componentNode');

  // ---- 1) 每条 coarse bind 边 → (组件 → api) 主绑定 ----
  const bindingsByComponent = new Map<string, { edgeId: string; apiId: string; sourceField: string }>();
  base.edges.forEach((edge) => {
    const id = String(edge.id || '');
    if (!id.startsWith('bind-')) return;
    const sourceNodeId = String(edge.source);
    if (!sourceNodeId.startsWith('api-')) return; // dict 绑定保持 coarse，不做字段级展开
    const apiId = sourceNodeId.slice(4);
    const elId = componentNodeById[edge.target]?.data?.config?.id as string | undefined;
    if (!elId || bindingsByComponent.has(elId)) return;
    bindingsByComponent.set(elId, { edgeId: id, apiId, sourceField: String(edge.label ?? '') });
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

  bindingsByComponent.forEach((binding, elId) => {
    const componentNode = componentNodeById[`comp-${elId}`];
    const element = map[elId];
    if (!componentNode) return;
    const targets = scanConsumedPoints(element);
    const apiName = apis[binding.apiId]?.name || binding.apiId;
    // 无论是否展开都挂组件级数据源信息，供面板展示
    const previousData: FlowNodeData = componentNode.data ?? { label: '', nodeType: 'component' };
    componentNode.data = {
      ...previousData,
      config: {
        ...(previousData.config || {}),
        apiInfo: { apiId: binding.apiId, apiName, sourceField: binding.sourceField, structured: targets.length > 0 },
      },
    };
    if (!targets.length) return; // 保留 coarse 边
    const keys = candidatesOf(binding.apiId);
    const spots = targets.map((point, index) => {
      const count = targets.length;
      const percent = count === 1 ? 50 : Math.round((6 + (index * (94 - 6)) / (count - 1)) * 100) / 100;
      const slug = point.slotKey.replace(/[^A-Za-z0-9_-]/g, '_');
      const target: MappingTarget = { kind: 'literalKey', propPath: point.propPath };
      return {
        handleId: `map-${elId}-${slug}`,
        offsetPct: `${percent}%`,
        field: point.field,
        slotKey: point.slotKey,
        slotLabel: point.slotLabel,
        target,
        resolved: keys.length === 0 ? true : keys.includes(point.field),
      };
    });
    expanded.set(elId, spots);
  });

  // ---- 3) 组件节点补上底部字段手柄 ----
  componentNodes.forEach((componentNode) => {
    const elId = componentNode.data?.config?.id as string | undefined;
    const spots = elId ? expanded.get(elId) : undefined;
    if (!spots?.length) return;
    const previousData: FlowNodeData = componentNode.data ?? { label: '', nodeType: 'component' };
    componentNode.data = {
      ...previousData,
      handleSpots: spots.map((spot) => ({
        id: spot.handleId,
        side: 'bottom',
        offsetPct: spot.offsetPct,
        color: spot.resolved ? MAP_OK : MAP_MISS,
      })),
    };
  });

  // ---- 4) 连线：剔除被展开组件的 coarse 边，加入字段级边 ----
  const dropCoarse = new Set<string>();
  expanded.forEach((_, elId) => {
    const binding = bindingsByComponent.get(elId);
    if (binding) dropCoarse.add(binding.edgeId);
  });
  const keptEdges = base.edges.filter((edge) => !dropCoarse.has(edge.id));

  const mappingEdges: FlowEdge[] = [];
  expanded.forEach((spots, elId) => {
    const binding = bindingsByComponent.get(elId)!;
    const source = `api-${binding.apiId}`;
    const target = `comp-${elId}`;
    spots.forEach((spot) => {
      const mapping: FieldMapping = {
        apiId: binding.apiId,
        compId: elId,
        field: spot.field,
        target: spot.target,
        slotKey: spot.slotKey,
        slotLabel: spot.slotLabel,
        resolved: spot.resolved,
      };
      mappingEdges.push({
        id: `map-${source}-${target}-${spot.slotKey.replace(/[^A-Za-z0-9_-]/g, '_')}`,
        source,
        target,
        sourceHandle: 'data-out',
        targetHandle: spot.handleId,
        type: 'smoothstep',
        label: spot.field,
        labelShowBg: true,
        labelStyle,
        markerEnd: spot.resolved ? 'url(#arrow-data)' : 'url(#arrow-miss)',
        data: { mapping },
        style: spot.resolved
          ? { stroke: MAP_OK, strokeWidth: 1.2 }
          : { stroke: MAP_MISS, strokeWidth: 1.2, strokeDasharray: '5 4' },
      });
    });
  });

  return {
    nodes: [...dataNodes, ...componentNodes],
    edges: [...keptEdges, ...mappingEdges],
    apiFields,
  };
}
