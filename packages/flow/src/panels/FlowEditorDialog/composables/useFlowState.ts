import { computed, ref } from 'vue';
import { confirmDelete } from '@free-code/ui';
import type { FlowNodeData } from '../../../types';
import type { MappingEntry } from '../../../utils/mappingWriteback';

/** 可编辑模式下的历史栈上限 */
const HISTORY_LIMIT = 30;

/**
 * 图数据状态（vue-flow 节点/边 + 选中）与撤销重做历史。
 * 用 any 避免 vue-flow 泛型类型冲突。
 */
export const useFlowState = () => {
  const nodes = ref<any[]>([]);
  const edges = ref<any[]>([]);
  const selectedNodeId = ref<string | null>(null);
  /** 选中边（data-mapping：Delete 删除该映射边用） */
  const selectedEdgeId = ref<string | null>(null);
  /** data-mapping 面板下拉候选：apiId → 源字段 */
  const apiFields = ref<Record<string, string[]>>({});
  /** data-mapping 打开/重生成时的映射基线（保存时 diff 依据） */
  const baselineEntries = ref<MappingEntry[]>([]);

  const selectedNode = computed(() => nodes.value.find((node) => node.id === selectedNodeId.value) || null);

  // ---- 撤销/重做（仅可编辑模式有意义；只读模式不产生历史） ----
  const historyPast = ref<string[]>([]);
  const historyFuture = ref<string[]>([]);
  const canUndo = computed(() => historyPast.value.length > 0);
  const canRedo = computed(() => historyFuture.value.length > 0);

  const snapshot = () => {
    historyPast.value.push(JSON.stringify({ nodes: nodes.value, edges: edges.value }));
    if (historyPast.value.length > HISTORY_LIMIT) historyPast.value.shift();
    historyFuture.value = [];
  };
  const undo = () => {
    if (!historyPast.value.length) return;
    historyFuture.value.push(JSON.stringify({ nodes: nodes.value, edges: edges.value }));
    const previous = JSON.parse(historyPast.value.pop()!);
    nodes.value = previous.nodes;
    edges.value = previous.edges;
  };
  const redo = () => {
    if (!historyFuture.value.length) return;
    historyPast.value.push(JSON.stringify({ nodes: nodes.value, edges: edges.value }));
    const next = JSON.parse(historyFuture.value.pop()!);
    nodes.value = next.nodes;
    edges.value = next.edges;
  };
  /** 整体替换（构建/重新生成入口），并清空历史 */
  const setFlow = (nextNodes: any[], nextEdges: any[]) => {
    nodes.value = nextNodes;
    edges.value = nextEdges;
    historyPast.value = [];
    historyFuture.value = [];
  };

  // ---- 图结构变更（仅可编辑模式触发） ----
  const removeNode = async (id: string) => {
    const targetNode = nodes.value.find((node) => node.id === id);
    if (!targetNode) return;
    const ok = await confirmDelete(`确定删除节点「${targetNode.data?.label || id}」吗？`);
    if (!ok) return;
    snapshot();
    nodes.value = nodes.value.filter((node) => node.id !== id);
    edges.value = edges.value.filter((edge: any) => edge.source !== id && edge.target !== id);
    if (selectedNodeId.value === id) selectedNodeId.value = null;
    if (selectedEdgeId.value) selectedEdgeId.value = null;
  };
  const addEdge = (edge: any) => {
    snapshot();
    edges.value = [...edges.value, edge];
  };
  const updateNodeData = (id: string, data: Partial<FlowNodeData>) => {
    nodes.value = nodes.value.map((node) => (node.id === id ? { ...node, data: { ...node.data, ...data } } : node));
  };

  // ---- 选中 ----
  const selectNode = (id: string | null) => {
    selectedNodeId.value = id;
  };

  return {
    nodes,
    edges,
    selectedNodeId,
    selectedEdgeId,
    apiFields,
    baselineEntries,
    selectedNode,
    canUndo,
    canRedo,
    snapshot,
    undo,
    redo,
    setFlow,
    removeNode,
    addEdge,
    updateNodeData,
    selectNode,
  };
};

export type FlowState = ReturnType<typeof useFlowState>;
