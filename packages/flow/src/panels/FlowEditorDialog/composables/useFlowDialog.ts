import { computed, onUnmounted, watch } from 'vue';
import { useVueFlow } from '@vue-flow/core';
import type { FlowMode } from '../../../types';
import { autoLayout } from '../../../utils/autoLayout';
import { extractMappingEntries, type MappingEntry } from '../../../utils/mappingWriteback';
import { MODE_BUILDERS } from '../constants';
import { isTextInput } from '../utils';
import { useFlowState } from './useFlowState';
import { useFlowMapping } from './useFlowMapping';

export interface FlowSavePayload {
  mode: FlowMode;
  nodes: any[];
  edges: any[];
  baseline: MappingEntry[];
}

interface FlowDialogOptions {
  modelValue: () => boolean;
  mode: () => FlowMode;
  sourceData: () => any;
  readonly: () => boolean;
  /** vue-flow 实例 id：多个弹窗同时存在时必须各自独立 */
  flowId: () => string;
  onSave: (payload: FlowSavePayload) => void;
  onClose: () => void;
}

/**
 * 流程弹窗的全部状态与副作用：图数据、撤销重做、映射边编辑、快捷键、初始化与保存。
 * 只读判定：page-overview 是只读血缘总览；event-chain / data-mapping 可编辑，跟随 readonly。
 */
export const useFlowDialog = (options: FlowDialogOptions) => {
  const state = useFlowState();
  const { nodes, edges, selectedNodeId, selectedEdgeId, apiFields, baselineEntries, selectedNode, canUndo, canRedo } =
    state;
  const { removeMappingEdgeById, removeMappingByKey, setMappingField } = useFlowMapping(state);

  const isReadonly = computed(() => options.readonly() || options.mode() === 'page-overview');
  const editable = computed(() => !isReadonly.value);

  // ---- vue-flow 实例（按 flowId 隔离）----
  const {
    fitView,
    onConnect,
    onNodeClick,
    onEdgeClick,
    onPaneClick: onVueFlowPaneClick,
  } = useVueFlow({
    id: options.flowId(),
  });

  onConnect((params) => {
    if (options.mode() === 'data-mapping') return; // 字段映射走右侧面板编辑，不支持拖线创建
    state.addEdge({
      id: `e-${params.source}-${params.target}`,
      source: params.source,
      target: params.target,
      type: 'default',
    });
  });
  onNodeClick(({ node }) => {
    selectedEdgeId.value = null;
    state.selectNode(node.id);
  });
  onEdgeClick(({ edge }) => {
    if (options.mode() !== 'data-mapping') return;
    selectedEdgeId.value = edge.id;
    // 点映射边 → 面板展示目标组件的映射行（Delete 可删这条边）
    state.selectNode(edge.data?.mapping && edge.target ? edge.target : null);
  });
  onVueFlowPaneClick(() => {
    selectedEdgeId.value = null;
    state.selectNode(null);
  });

  /** 面板内双向跳选（清除边选中态，与点画布节点一致） */
  const handlePanelSelect = (id: string) => {
    selectedEdgeId.value = null;
    state.selectNode(id);
  };

  // ---- 图数据初始化：打开 / 点「重新生成」时按当前模式重建 ----
  const initFlow = () => {
    const sourceData = options.sourceData();
    if (!sourceData) return;
    const build = MODE_BUILDERS[options.mode()];
    const result = build(sourceData);
    if (options.mode() === 'data-mapping') {
      apiFields.value = (result as any).apiFields || {};
      baselineEntries.value = extractMappingEntries((result as any).edges || []);
    }
    state.setFlow(result.nodes || [], result.edges || []);
    // vue-flow 实例内部节点注册是异步的，数据挂载完成后再做视口适配
    setTimeout(() => fitView({ padding: 0.2 }), 150);
  };

  // immediate：调用方通常用 `v-if` 懒挂载弹窗（首屏不拉 vue-flow），挂载时 modelValue 已经是 true，
  // 只靠值变化监听会漏掉首次打开 —— 弹窗打开却没有任何节点。
  watch(
    options.modelValue,
    (open) => {
      if (open) initFlow();
    },
    { immediate: true },
  );

  // ---- 快捷键：只在弹窗打开时挂载；焦点在输入框内时不拦截（避免吞表单撤销 / 误删节点）----
  const handleKeydown = (event: KeyboardEvent) => {
    if (!editable.value) return;
    if (isTextInput(event.target)) return;
    const modifier = event.ctrlKey || event.metaKey;
    if (modifier && event.key === 'z') {
      event.preventDefault();
      if (event.shiftKey) state.redo();
      else state.undo();
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      if (options.mode() === 'data-mapping') {
        // 数据映射里 Delete 只作用于「选中的映射边」（解除该槽位映射），不允许删节点
        if (selectedEdgeId.value) void removeMappingEdgeById(selectedEdgeId.value);
      } else if (selectedNodeId.value) {
        void state.removeNode(selectedNodeId.value);
      }
    }
  };
  // 同上：懒挂载时挂载即打开，需要立刻挂上快捷键监听
  watch(
    options.modelValue,
    (open) => {
      if (open) document.addEventListener('keydown', handleKeydown);
      else document.removeEventListener('keydown', handleKeydown);
    },
    { immediate: true },
  );
  onUnmounted(() => document.removeEventListener('keydown', handleKeydown));

  // ---- 面板动作 ----
  const handleSave = () => {
    // baseline：打开/重生成时的映射基线，调用方据此 diff 落库（无改动则不写）
    options.onSave({
      mode: options.mode(),
      nodes: nodes.value,
      edges: edges.value,
      baseline: baselineEntries.value,
    });
  };
  const handleAutoLayout = () => {
    if (!editable.value) return; // 只读总览的布局是推导出来的，手动重排会打乱语义
    autoLayout(nodes.value, edges.value);
    setTimeout(() => fitView({ padding: 0.2 }), 50);
  };
  const handleNodeUpdate = (config: Record<string, any>) => {
    if (selectedNodeId.value) state.updateNodeData(selectedNodeId.value, { config });
  };
  /** MappingPropertyPanel 的跳选（清边选中态后选中） */
  const onPanelSelect = (id: string) => handlePanelSelect(id);

  return {
    nodes,
    edges,
    selectedNode,
    apiFields,
    isReadonly,
    editable,
    canUndo,
    canRedo,
    fitView,
    undo: state.undo,
    redo: state.redo,
    initFlow,
    handleSave,
    handleClose: options.onClose,
    handleAutoLayout,
    handleNodeUpdate,
    onPanelSelect,
    setMappingField,
    removeMappingByKey,
  };
};

export type FlowDialog = ReturnType<typeof useFlowDialog>;
