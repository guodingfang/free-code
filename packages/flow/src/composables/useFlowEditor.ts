import { ref, computed } from 'vue';
import type { FlowNodeData } from '../types';

/** 流程编辑器核心状态管理 */
export function useFlowEditor() {
  const nodes = ref<any[]>([]);
  const edges = ref<any[]>([]);
  const selectedNodeId = ref<string | null>(null);

  const _historyPast = ref<string[]>([]);
  const _historyFuture = ref<string[]>([]);

  const selectedNode = computed(() => nodes.value.find((node) => node.id === selectedNodeId.value) || null);

  function snapshot() {
    const snapshotData = JSON.stringify({ nodes: nodes.value, edges: edges.value });
    _historyPast.value.push(snapshotData);
    if (_historyPast.value.length > 30) _historyPast.value.shift();
    _historyFuture.value = [];
  }

  function undo() {
    if (!_historyPast.value.length) return;
    const current = JSON.stringify({ nodes: nodes.value, edges: edges.value });
    _historyFuture.value.push(current);
    const previous = JSON.parse(_historyPast.value.pop()!);
    nodes.value = previous.nodes;
    edges.value = previous.edges;
  }

  function redo() {
    if (!_historyFuture.value.length) return;
    const current = JSON.stringify({ nodes: nodes.value, edges: edges.value });
    _historyPast.value.push(current);
    const next = JSON.parse(_historyFuture.value.pop()!);
    nodes.value = next.nodes;
    edges.value = next.edges;
  }

  function addNode(node: any) {
    snapshot();
    nodes.value = [...nodes.value, node];
  }

  function removeNode(id: string) {
    snapshot();
    nodes.value = nodes.value.filter((node) => node.id !== id);
    edges.value = edges.value.filter((edge: any) => edge.source !== id && edge.target !== id);
    if (selectedNodeId.value === id) selectedNodeId.value = null;
  }

  function updateNodeData(id: string, data: Partial<FlowNodeData>) {
    nodes.value = nodes.value.map((node) => {
      if (node.id !== id) return node;
      return { ...node, data: { ...node.data, ...data } };
    });
  }

  function addEdge(edge: any) {
    snapshot();
    edges.value = [...edges.value, edge];
  }

  function removeEdge(id: string) {
    snapshot();
    edges.value = edges.value.filter((edge: any) => edge.id !== id);
  }

  function selectNode(id: string | null) {
    selectedNodeId.value = id;
  }

  function setFlow(newNodes: any[], newEdges: any[]) {
    nodes.value = newNodes;
    edges.value = newEdges;
    _historyPast.value = [];
    _historyFuture.value = [];
  }

  return {
    nodes,
    edges,
    selectedNodeId,
    selectedNode,
    undo,
    redo,
    addNode,
    removeNode,
    updateNodeData,
    addEdge,
    removeEdge,
    selectNode,
    setFlow,
    canUndo: computed(() => _historyPast.value.length > 0),
    canRedo: computed(() => _historyFuture.value.length > 0),
  };
}
