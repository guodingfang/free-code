import { defineComponent, ref, computed, watch, onUnmounted, type PropType } from 'vue';
import { VueFlow, useVueFlow } from '@vue-flow/core';
import { Controls } from '@vue-flow/controls';
import { MiniMap } from '@vue-flow/minimap';
import { ElDialog } from 'element-plus';
import { css } from '@emotion/css';

import type { FlowMode, FlowNodeData } from '../types';

// 自定义节点：只注册当前两种模式实际用到的节点类型。
// （vue-flow 通过 nodeTypes prop 解析自定义节点，slot key 需带 node- 前缀，
//   裸 key 无法命中 → 节点回退默认渲染并产生 [object Object]。模块级常量保证引用稳定。）
import TriggerNode from '../nodes/TriggerNode';
import ActionNode from '../nodes/ActionNode';
import DataSourceNode from '../nodes/DataSourceNode';
import ComponentNode from '../nodes/ComponentNode';

// 面板
import FlowToolbar from './FlowToolbar';
import NodePropertyPanel from './NodePropertyPanel';
import OverviewPropertyPanel from './OverviewPropertyPanel';

// 图数据构建（纯函数：每种模式把页面/事件数据推导成节点与连线）
import { eventToFlow } from '../utils/flowConverter';
import { autoLayout } from '../utils/autoLayout';
import { buildPageOverview } from '../utils/buildPageOverview';

const nodeTypes: Record<string, any> = {
  triggerNode: TriggerNode,
  actionNode: ActionNode,
  dataSourceNode: DataSourceNode,
  componentNode: ComponentNode,
};

/** 模式 → 节点/连线构建器 */
const MODE_BUILDERS: Record<FlowMode, (sourceData: any) => { nodes: any[]; edges: any[] }> = {
  'event-chain': (sourceData) => eventToFlow(sourceData),
  'page-overview': (sourceData) => buildPageOverview(sourceData),
};

/** 模式 → 弹窗标题 */
const MODE_TITLES: Record<FlowMode, string> = {
  'event-chain': '事件动作链编辑器',
  'page-overview': '页面数据流总览',
};

/** 总览边引用的箭头 marker（颜色与连线语义一一对应） */
const EDGE_MARKERS = [
  { id: 'arrow-data', color: '#409eff' },
  { id: 'arrow-trigger', color: '#e6a23c' },
  { id: 'arrow-ref', color: '#13c2c2' },
];

/**
 * 全屏弹窗：ElDialog 的 class 会直接落在 `.el-dialog` 节点上（EP dialog-content 根元素），
 * 因此容器级规则用 `&` 命中自身（写 `& .el-dialog` 是后代选择器永远不会生效）。
 * 布局：.el-dialog(100% 高度 flex column) → header(定高) + body(flex:1) → canvasArea(flex:1) → flowWrap(flex:1)。
 * 每层 flex 子项都要 min-height:0，否则内容会把弹窗撑高而不是填满。
 */
const dialogClass = css({
  display: 'flex',
  flexDirection: 'column',
  width: '100%',
  maxWidth: '100%',
  height: '100%',
  maxHeight: '100%',
  margin: '0 !important',
  padding: '0 !important',
  borderRadius: '0',
  overflow: 'hidden !important',
  '& .el-dialog__header': {
    flex: '0 0 auto',
    minHeight: '0',
    display: 'flex',
    alignItems: 'center',
    height: '48px',
    padding: '0 48px 0 16px',
    margin: '0',
    borderBottom: '1px solid var(--el-border-color-lighter)',
    cursor: 'default',
  },
  '& .el-dialog__title': { fontSize: '15px', fontWeight: 600, color: 'var(--el-text-color-primary)' },
  '& .el-dialog__headerbtn': { top: '0', right: '0', height: '48px', width: '48px' },
  '& .el-dialog__body': {
    flex: '1 1 auto',
    minHeight: '0',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    padding: '0',
    color: 'var(--el-text-color-primary)',
  },
});
const canvasArea = css({
  flex: '1 1 auto',
  minHeight: '0',
  minWidth: '0',
  display: 'flex',
  overflow: 'hidden',
  background: 'var(--el-bg-color)',
});
const flowWrap = css({
  flex: '1 1 auto',
  minWidth: '0',
  minHeight: '0',
  position: 'relative',
  overflow: 'hidden',
  // 主题自适应点阵网格（替代 @vue-flow/background：其 fill 走 SVG 属性，CSS var 不生效）
  backgroundImage: 'radial-gradient(var(--el-border-color-lighter) 1px, transparent 1.4px)',
  backgroundSize: '18px 18px',
  '& > .vue-flow': { position: 'absolute', top: '0', left: '0', right: '0', bottom: '0' },
  '& .vue-flow__panel': { zIndex: '10' },
});
const emptyHint = css({
  position: 'absolute',
  top: '50%',
  left: '50%',
  transform: 'translate(-50%, -50%)',
  color: 'var(--el-text-color-secondary)',
  fontSize: '14px',
  userSelect: 'none',
});

// 深色模式：@vue-flow 的 controls/minimap/edge 文本都是硬编码浅色，需在 html.dark 下用 EP 变量覆盖
const darkFlowCss = css({
  'html.dark & .vue-flow__controls-button': {
    background: 'var(--el-fill-color)',
    borderBottomColor: 'var(--el-border-color-lighter)',
  },
  'html.dark & .vue-flow__controls-button svg': { fill: 'var(--el-text-color-primary)' },
  'html.dark & .vue-flow__minimap': { background: 'var(--el-bg-color-overlay)' },
  'html.dark & .vue-flow__edge-textbg': { fill: 'var(--el-bg-color-overlay)' },
  'html.dark & .vue-flow__edge-text': { fill: 'var(--el-text-color-primary)' },
});

import '@vue-flow/core/dist/style.css';
import '@vue-flow/core/dist/theme-default.css';
import '@vue-flow/controls/dist/style.css';
import '@vue-flow/minimap/dist/style.css';

/** 键盘事件目标是否为可编辑文本（输入框/富文本），这些键应交给原生行为 */
function isTextInput(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || typeof el.tagName !== 'string') return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || el.isContentEditable;
}

export default defineComponent({
  name: 'FlowEditorDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    mode: { type: String as PropType<FlowMode>, required: true },
    sourceData: { type: Object as PropType<any>, default: null },
    readonly: { type: Boolean, default: false },
    /**
     * vue-flow 实例 id：同时存在多个 FlowEditorDialog（如事件链编辑 + 页面数据流总览）时
     * 必须各自独立，否则共享同一 graph store 会互相覆盖。
     */
    flowId: { type: String, default: 'flow-editor' },
  },
  emits: ['update:modelValue', 'save'],
  setup(props, { emit }) {
    // ---- 图数据状态（vue-flow 节点/边 + 选中） ----
    // 用 any 避免 vue-flow 泛型类型冲突
    const nodes = ref<any[]>([]);
    const edges = ref<any[]>([]);
    const selectedNodeId = ref<string | null>(null);

    const selectedNode = computed(() => nodes.value.find((n) => n.id === selectedNodeId.value) || null);

    // ---- 可编辑性 ----
    // page-overview 是只读血缘总览；event-chain 可编辑，跟随 readonly prop
    const isReadonly = computed(() => props.readonly || props.mode === 'page-overview');
    const editable = computed(() => !isReadonly.value);

    // ---- 撤销/重做（仅可编辑模式有意义；只读模式不产生历史） ----
    const historyPast = ref<string[]>([]);
    const historyFuture = ref<string[]>([]);
    const snapshot = () => {
      historyPast.value.push(JSON.stringify({ nodes: nodes.value, edges: edges.value }));
      if (historyPast.value.length > 30) historyPast.value.shift();
      historyFuture.value = [];
    };
    const undo = () => {
      if (!historyPast.value.length) return;
      historyFuture.value.push(JSON.stringify({ nodes: nodes.value, edges: edges.value }));
      const prev = JSON.parse(historyPast.value.pop()!);
      nodes.value = prev.nodes;
      edges.value = prev.edges;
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
    const removeNode = (id: string) => {
      snapshot();
      nodes.value = nodes.value.filter((n) => n.id !== id);
      edges.value = edges.value.filter((e: any) => e.source !== id && e.target !== id);
      if (selectedNodeId.value === id) selectedNodeId.value = null;
    };
    const addEdge = (edge: any) => {
      snapshot();
      edges.value = [...edges.value, edge];
    };
    const updateNodeData = (id: string, data: Partial<FlowNodeData>) => {
      nodes.value = nodes.value.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...data } } : n));
    };

    // ---- 选中 ----
    const selectNode = (id: string | null) => {
      selectedNodeId.value = id;
    };

    // ---- vue-flow 实例（按 flowId 隔离）----
    const { fitView, onConnect, onNodeClick, onPaneClick: onVueFlowPaneClick } = useVueFlow({ id: props.flowId });

    onConnect((params) => {
      addEdge({
        id: `e-${params.source}-${params.target}`,
        source: params.source,
        target: params.target,
        type: 'default',
      });
    });
    onNodeClick(({ node }) => selectNode(node.id));
    onVueFlowPaneClick(() => selectNode(null));

    // ---- 图数据初始化：打开 / 点「重新生成」时按当前模式重建 ----
    const initFlow = () => {
      if (!props.sourceData) return;
      const build = MODE_BUILDERS[props.mode];
      const { nodes: nextNodes, edges: nextEdges } = build(props.sourceData);
      setFlow(nextNodes, nextEdges);
      // vue-flow 实例内部节点注册是异步的，数据挂载完成后再做视口适配
      setTimeout(() => fitView({ padding: 0.2 }), 150);
    };

    watch(
      () => props.modelValue,
      (open) => {
        if (open) initFlow();
      },
    );

    // ---- 快捷键：只在弹窗打开时挂载；焦点在输入框内时不拦截（避免吞表单撤销 / 误删节点）----
    const handleKeydown = (e: KeyboardEvent) => {
      if (!editable.value) return;
      if (isTextInput(e.target)) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedNodeId.value) removeNode(selectedNodeId.value);
      }
    };
    watch(
      () => props.modelValue,
      (open) => {
        if (open) document.addEventListener('keydown', handleKeydown);
        else document.removeEventListener('keydown', handleKeydown);
      },
    );
    onUnmounted(() => document.removeEventListener('keydown', handleKeydown));

    // ---- 面板动作 ----
    const handleSave = () => {
      emit('save', { mode: props.mode, nodes: nodes.value, edges: edges.value });
    };
    const handleClose = () => emit('update:modelValue', false);
    const handleAutoLayout = () => {
      if (!editable.value) return; // 只读总览的布局是推导出来的，手动重排会打乱语义
      autoLayout(nodes.value, edges.value);
      setTimeout(() => fitView({ padding: 0.2 }), 50);
    };
    const handleNodeUpdate = (config: Record<string, any>) => {
      if (selectedNodeId.value) updateNodeData(selectedNodeId.value, { config });
    };

    return () => {
      const canUndo = historyPast.value.length > 0;
      const canRedo = historyFuture.value.length > 0;

      return (
        <ElDialog
          modelValue={props.modelValue}
          onUpdate:modelValue={(v: boolean) => emit('update:modelValue', v)}
          fullscreen
          title={MODE_TITLES[props.mode]}
          width="100%"
          class={[dialogClass, darkFlowCss]}
          destroyOnClose
        >
          <FlowToolbar
            canUndo={canUndo}
            canRedo={canRedo}
            nodeCount={nodes.value.length}
            edgeCount={edges.value.length}
            mode={props.mode}
            readonly={isReadonly.value}
            regenerable={props.mode === 'page-overview'}
            onUndo={undo}
            onRedo={redo}
            onFitView={() => fitView({ padding: 0.2 })}
            onSave={handleSave}
            onClose={handleClose}
            onAutoLayout={handleAutoLayout}
            onRegenerate={initFlow}
          />
          <div class={canvasArea}>
            <div class={flowWrap}>
              <VueFlow
                id={props.flowId}
                v-model:nodes={nodes.value}
                v-model:edges={edges.value}
                nodeTypes={nodeTypes}
                fitViewOnInit
                snapToGrid
                snapGrid={[10, 10]}
                defaultEdgeOptions={{ type: 'smoothstep' }}
                nodesDraggable={editable.value || props.mode === 'page-overview'}
                nodesConnectable={editable.value}
              >
                <Controls />
                <MiniMap />
              </VueFlow>

              {/* 连线箭头 marker：url(#id) 由各构建器生成的边引用 */}
              <svg style={{ position: 'absolute', width: 0, height: 0 }}>
                <defs>
                  {EDGE_MARKERS.map((m) => (
                    <marker
                      key={m.id}
                      id={m.id}
                      viewBox="0 0 10 10"
                      refX="10"
                      refY="5"
                      markerWidth="8"
                      markerHeight="8"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 0 L 10 5 L 0 10 z" fill={m.color} />
                    </marker>
                  ))}
                </defs>
              </svg>

              {props.mode === 'page-overview' && !nodes.value.length ? (
                <div class={emptyHint}>当前页面没有可展示的组件 / 数据源 / 变量</div>
              ) : null}
            </div>

            {props.mode === 'page-overview' ? (
              <OverviewPropertyPanel node={selectedNode.value} nodes={nodes.value} edges={edges.value} />
            ) : (
              <NodePropertyPanel node={selectedNode.value} onUpdate={handleNodeUpdate} />
            )}
          </div>
        </ElDialog>
      );
    };
  },
});
