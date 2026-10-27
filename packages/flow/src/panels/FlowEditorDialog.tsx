import { defineComponent, ref, computed, watch, onUnmounted, h, type PropType, type Component } from 'vue';
import { VueFlow, useVueFlow } from '@vue-flow/core';
import { Controls } from '@vue-flow/controls';
import { MiniMap } from '@vue-flow/minimap';
import { ElDialog, ElMessageBox } from 'element-plus';
import { css } from '@emotion/css';
import { MousePointerClick, Network, Workflow, Zap } from '@free-code/icons';
import { PanelEmpty } from '@free-code/ui';

import type { FlowMode, FlowNodeData } from '../types';
import { FLOW_COLORS } from '../utils/flowColors';

// 自定义节点：只注册当前模式实际用到的节点类型。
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
import MappingPropertyPanel from './MappingPropertyPanel';

// 图数据构建（纯函数：每种模式把页面/事件数据推导成节点与连线）
import { eventToFlow } from '../utils/flowConverter';
import { autoLayout } from '../utils/autoLayout';
import { buildPageOverview } from '../utils/buildPageOverview';
import { buildDataMapping } from '../utils/buildDataMapping';
import { extractMappingEntries, type MappingEntry } from '../utils/mappingWriteback';

const nodeTypes: Record<string, any> = {
  triggerNode: TriggerNode,
  actionNode: ActionNode,
  dataSourceNode: DataSourceNode,
  componentNode: ComponentNode,
};

/** 删除二次确认：确认返回 true，取消（ElMessageBox reject）返回 false */
const confirmRemove = (message: string): Promise<boolean> =>
  ElMessageBox.confirm(message, '删除确认', {
    type: 'warning',
    confirmButtonText: '删除',
    cancelButtonText: '取消',
    confirmButtonClass: 'el-button--danger',
  })
    .then(() => true)
    .catch(() => false);

/** 模式 → 节点/连线构建器（data-mapping 额外返回 apiFields 供面板下拉） */
type BuilderResult = { nodes: any[]; edges: any[]; apiFields?: Record<string, string[]> };
const MODE_BUILDERS: Record<FlowMode, (sourceData: any) => BuilderResult> = {
  'event-chain': (sourceData) => eventToFlow(sourceData),
  'page-overview': (sourceData) => buildPageOverview(sourceData),
  'data-mapping': (sourceData) => buildDataMapping(sourceData),
};

/** 模式 → 弹窗标题 + 标题图标 + 一句说明（说明同时承担「这张图能做什么」的引导） */
const MODE_META: Record<FlowMode, { title: string; icon: Component; description: string }> = {
  'event-chain': {
    title: '事件动作链编辑器',
    icon: Zap,
    description: '按触发顺序编排动作，可拖线连接节点、按 Delete 删除选中节点',
  },
  'page-overview': {
    title: '页面数据流总览',
    icon: Network,
    description: '只读血缘视图：组件树、数据来源与事件触发关系',
  },
  'data-mapping': {
    title: '页面数据流 · 双向映射',
    icon: Workflow,
    description: '接口字段 → 组件消费槽位的字段级映射，改完点右上「保存」写回页面',
  },
};

/** 总览边引用的箭头 marker（颜色与连线语义一一对应） */
const EDGE_MARKERS = [
  { id: 'arrow-data', color: FLOW_COLORS.primary },
  { id: 'arrow-trigger', color: FLOW_COLORS.trigger },
  { id: 'arrow-ref', color: FLOW_COLORS.ref },
  { id: 'arrow-miss', color: FLOW_COLORS.danger },
  { id: 'arrow-success', color: FLOW_COLORS.success },
  { id: 'arrow-fail', color: FLOW_COLORS.danger },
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
  background: 'var(--background-color)',
  '& .el-dialog__header': {
    flex: '0 0 auto',
    minHeight: '0',
    display: 'flex',
    alignItems: 'center',
    height: '64px',
    padding: '0 56px 0 16px',
    margin: '0',
    borderBottom: '1px solid var(--border-color-light)',
    background: 'var(--background-color-white)',
    cursor: 'default',
  },
  '& .el-dialog__headerbtn': {
    top: '0',
    right: '0',
    height: '64px',
    width: '48px',
    '& .el-dialog__close': { fontSize: '18px', color: 'var(--foreground-color-secondary)' },
    '&:hover .el-dialog__close': { color: 'var(--primary-color)' },
    '&:focus-visible': { outline: '2px solid var(--border-color-focus)', outlineOffset: '-2px' },
  },
  '& .el-dialog__body': {
    flex: '1 1 auto',
    minHeight: '0',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    padding: '0',
    color: 'var(--foreground-color)',
  },
});
const headerContent = css({ display: 'flex', alignItems: 'center', gap: '10px', minWidth: '0' });
const headerIcon = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '32px',
  height: '32px',
  flexShrink: '0',
  borderRadius: '9px',
  background: 'color-mix(in srgb, var(--primary-color) 12%, transparent)',
  color: 'var(--primary-color)',
});
const headerText = css({ display: 'flex', flexDirection: 'column', gap: '1px', minWidth: '0' });
const headerTitle = css({
  fontSize: '14px',
  fontWeight: 600,
  lineHeight: '20px',
  color: 'var(--foreground-color-emphasis)',
});
const headerDesc = css({
  fontSize: '11.5px',
  lineHeight: '16px',
  color: 'var(--foreground-color-secondary)',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});
const canvasArea = css({
  flex: '1 1 auto',
  minHeight: '0',
  minWidth: '0',
  display: 'flex',
  overflow: 'hidden',
  background: 'var(--background-color-emphasis)',
});
const flowWrap = css({
  flex: '1 1 auto',
  minWidth: '0',
  minHeight: '0',
  position: 'relative',
  overflow: 'hidden',
  // 主题自适应点阵网格（替代 @vue-flow/background：其 fill 走 SVG 属性，CSS var 不生效）
  backgroundImage:
    'radial-gradient(color-mix(in srgb, var(--foreground-color) 13%, transparent) 1px, transparent 1.4px)',
  backgroundSize: '18px 18px',
  '& > .vue-flow': { position: 'absolute', top: '0', left: '0', right: '0', bottom: '0' },
  '& .vue-flow__panel': { zIndex: '10' },
});

/** 空态卡片：只挡住中间一小块，不拦截画布拖拽 */
const emptyCard = css({
  position: 'absolute',
  top: '50%',
  left: '50%',
  transform: 'translate(-50%, -50%)',
  width: '280px',
  borderRadius: '12px',
  border: '1px solid var(--border-color-light)',
  background: 'var(--background-color-white)',
  boxShadow: 'var(--shadow-md)',
  pointerEvents: 'none',
  userSelect: 'none',
});

/** 图例：只读总览 / 字段映射里说明连线语义，浅深色共用一套 token */
const legend = css({
  position: 'absolute',
  top: '12px',
  left: '12px',
  zIndex: '10',
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '6px 12px',
  maxWidth: '360px',
  padding: '7px 11px',
  borderRadius: '9px',
  border: '1px solid var(--border-color-light)',
  background: 'color-mix(in srgb, var(--background-color-white) 88%, transparent)',
  backdropFilter: 'blur(6px)',
  boxShadow: 'var(--shadow-sm)',
  fontSize: '11px',
  lineHeight: '16px',
  color: 'var(--foreground-color-secondary)',
  pointerEvents: 'none',
  userSelect: 'none',
});
const legendItem = css({ display: 'inline-flex', alignItems: 'center', gap: '5px', whiteSpace: 'nowrap' });

/**
 * vue-flow 内置控件 / 小地图 / 连线文字都是浅色硬编码，这里统一换成 token 皮肤：
 * 不再区分 html.dark，浅深色由 token 自己切换。
 */
const flowSkin = css({
  '& .vue-flow__node': { fontFamily: 'var(--font-family-base)' },
  '& .vue-flow__node.dragging .flow-node-card': { cursor: 'grabbing', boxShadow: 'var(--shadow-md)' },
  '& .vue-flow__node.selected .flow-node-card': {
    borderColor: 'var(--primary-color)',
    boxShadow: '0 0 0 2px color-mix(in srgb, var(--primary-color) 18%, transparent), var(--shadow-md)',
  },
  '& .vue-flow__handle': { transition: 'box-shadow .15s ease' },
  '& .vue-flow__handle:hover': {
    boxShadow: '0 0 0 3px color-mix(in srgb, var(--primary-color) 22%, transparent)',
  },
  '& .vue-flow__edge-path': {
    // 事件链的默认边没有内联样式，这里补 token 皮肤；总览边的内联 stroke 会覆盖它
    stroke: 'var(--border-color-strong)',
    strokeWidth: '1.4',
    transition: 'filter .15s ease, stroke .15s ease',
  },
  '& .vue-flow__edge:hover .vue-flow__edge-path': { stroke: 'var(--primary-color)' },
  '& .vue-flow__edge.selected .vue-flow__edge-path': {
    strokeWidth: '2.6 !important',
    filter: 'drop-shadow(0 0 3px color-mix(in srgb, var(--primary-color) 60%, transparent))',
  },
  '& .vue-flow__edge-text': { fill: 'var(--foreground-color-secondary)', fontSize: '11px' },
  '& .vue-flow__edge-textbg': { fill: 'var(--background-color-white)' },
  '& .vue-flow__controls': {
    borderRadius: '9px',
    overflow: 'hidden',
    border: '1px solid var(--border-color-light)',
    boxShadow: 'var(--shadow-sm)',
  },
  '& .vue-flow__controls-button': {
    width: '26px',
    height: '26px',
    background: 'var(--background-color-white)',
    borderBottom: '1px solid var(--border-color-light)',
    color: 'var(--foreground-color-secondary)',
    '&:hover': { background: 'var(--background-color-hover)', color: 'var(--foreground-color-emphasis)' },
  },
  '& .vue-flow__controls-button svg': { fill: 'currentColor', maxWidth: '12px', maxHeight: '12px' },
  '& .vue-flow__minimap': {
    overflow: 'hidden',
    borderRadius: '9px',
    border: '1px solid var(--border-color-light)',
    background: 'var(--background-color-white)',
    boxShadow: 'var(--shadow-sm)',
  },
  '& .vue-flow__minimap-mask': { fill: 'color-mix(in srgb, var(--foreground-color) 7%, transparent)' },
  '& .vue-flow__attribution': { background: 'transparent', color: 'var(--foreground-color-disabled)' },
});

import '@vue-flow/core/dist/style.css';
import '@vue-flow/core/dist/theme-default.css';
import '@vue-flow/controls/dist/style.css';
import '@vue-flow/minimap/dist/style.css';

/** 键盘事件目标是否为可编辑文本（输入框/富文本），这些键应交给原生行为 */
function isTextInput(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null;
  if (!element || typeof element.tagName !== 'string') return false;
  const tagName = element.tagName;
  return tagName === 'INPUT' || tagName === 'TEXTAREA' || element.isContentEditable;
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
    /** 选中边（data-mapping：Delete 删除该映射边用） */
    const selectedEdgeId = ref<string | null>(null);
    /** data-mapping 面板下拉候选：apiId → 源字段 */
    const apiFields = ref<Record<string, string[]>>({});
    /** data-mapping 打开/重生成时的映射基线（保存时 diff 依据） */
    const baselineEntries = ref<MappingEntry[]>([]);

    const selectedNode = computed(() => nodes.value.find((node) => node.id === selectedNodeId.value) || null);

    // ---- 可编辑性 ----
    // page-overview 是只读血缘总览；event-chain / data-mapping 可编辑，跟随 readonly prop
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
      const ok = await confirmRemove(`确定删除节点「${targetNode.data?.label || id}」吗？`);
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

    // ---- data-mapping 映射边编辑 ----
    const mappingEdge = (id: string) => edges.value.find((edge: any) => edge.id === id && edge.data?.mapping);
    const mappingEdgeByKey = (compId: string, slotKey: string) =>
      edges.value.find((edge: any) => edge.data?.mapping?.compId === compId && edge.data?.mapping?.slotKey === slotKey);

    const removeMappingEdgeById = async (id: string) => {
      const targetEdge = mappingEdge(id);
      if (!targetEdge) return;
      const mappingLabel = targetEdge?.data?.mapping?.slotLabel || targetEdge?.data?.mapping?.slotKey || '该槽位';
      const ok = await confirmRemove(`确定解除「${mappingLabel}」的数据映射吗？`);
      if (!ok) return;
      snapshot();
      edges.value = edges.value.filter((edge: any) => edge.id !== id);
      selectedEdgeId.value = null;
    };
    /** 面板「✕ 解除」：删掉该槽位的映射边（保存时 diff 会写回清空槽位字面量） */
    const removeMappingByKey = (compId: string, slotKey: string) => {
      const edge = mappingEdgeByKey(compId, slotKey);
      if (edge) removeMappingEdgeById(edge.id);
    };
    /** 面板改源字段：更新该映射边的字段与命中态 */
    const setMappingField = (compId: string, slotKey: string, field: string) => {
      const targetEdge = mappingEdgeByKey(compId, slotKey);
      if (!targetEdge) return;
      const apiId: string = targetEdge.data.mapping.apiId;
      const keys = apiFields.value[apiId] || [];
      const resolved = keys.length === 0 ? true : keys.includes(field);
      snapshot();
      edges.value = edges.value.map((edge: any) => {
        const mapping = edge?.data?.mapping;
        if (!mapping || mapping.compId !== compId || mapping.slotKey !== slotKey) return edge;
        return {
          ...edge,
          label: field,
          markerEnd: resolved ? 'url(#arrow-data)' : 'url(#arrow-miss)',
          data: { ...edge.data, mapping: { ...mapping, field, resolved } },
          style: resolved
            ? { stroke: FLOW_COLORS.primary, strokeWidth: 1.2 }
            : { stroke: FLOW_COLORS.danger, strokeWidth: 1.2, strokeDasharray: '5 4' },
        };
      });
    };

    // ---- 选中 ----
    const selectNode = (id: string | null) => {
      selectedNodeId.value = id;
    };

    // ---- vue-flow 实例（按 flowId 隔离）----
    const {
      fitView,
      onConnect,
      onNodeClick,
      onEdgeClick,
      onPaneClick: onVueFlowPaneClick,
    } = useVueFlow({
      id: props.flowId,
    });

    onConnect((params) => {
      if (props.mode === 'data-mapping') return; // 字段映射走右侧面板编辑，不支持拖线创建
      addEdge({
        id: `e-${params.source}-${params.target}`,
        source: params.source,
        target: params.target,
        type: 'default',
      });
    });
    onNodeClick(({ node }) => {
      selectedEdgeId.value = null;
      selectNode(node.id);
    });
    onEdgeClick(({ edge }) => {
      if (props.mode !== 'data-mapping') return;
      selectedEdgeId.value = edge.id;
      // 点映射边 → 面板展示目标组件的映射行（Delete 可删这条边）
      selectNode(edge.data?.mapping && edge.target ? edge.target : null);
    });
    onVueFlowPaneClick(() => {
      selectedEdgeId.value = null;
      selectNode(null);
    });

    /** 面板内双向跳选（清除边选中态，与点画布节点一致） */
    const handlePanelSelect = (id: string) => {
      selectedEdgeId.value = null;
      selectNode(id);
    };

    // ---- 图数据初始化：打开 / 点「重新生成」时按当前模式重建 ----
    const initFlow = () => {
      if (!props.sourceData) return;
      const build = MODE_BUILDERS[props.mode];
      const result = build(props.sourceData);
      if (props.mode === 'data-mapping') {
        apiFields.value = (result as any).apiFields || {};
        baselineEntries.value = extractMappingEntries((result as any).edges || []);
      }
      setFlow(result.nodes || [], result.edges || []);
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
    const handleKeydown = (event: KeyboardEvent) => {
      if (!editable.value) return;
      if (isTextInput(event.target)) return;
      const modifier = event.ctrlKey || event.metaKey;
      if (modifier && event.key === 'z') {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      } else if (event.key === 'Delete' || event.key === 'Backspace') {
        if (props.mode === 'data-mapping') {
          // 数据映射里 Delete 只作用于「选中的映射边」（解除该槽位映射），不允许删节点
          if (selectedEdgeId.value) void removeMappingEdgeById(selectedEdgeId.value);
        } else if (selectedNodeId.value) {
          void removeNode(selectedNodeId.value);
        }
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
      // baseline：打开/重生成时的映射基线，调用方据此 diff 落库（无改动则不写）
      emit('save', { mode: props.mode, nodes: nodes.value, edges: edges.value, baseline: baselineEntries.value });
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
    /** MappingPropertyPanel 的跳选（清边选中态后选中） */
    const onPanelSelect = (id: string) => handlePanelSelect(id);

    return () => {
      const canUndo = historyPast.value.length > 0;
      const canRedo = historyFuture.value.length > 0;
      const modeMeta = MODE_META[props.mode];
      const ModeIcon = modeMeta.icon;
      // 总览 / 字段映射用连线表达语义，配一条图例；事件链靠节点顺序即可读懂，不需要
      const legendEntries =
        props.mode === 'event-chain'
          ? []
          : [
              { label: '嵌套结构', color: FLOW_COLORS.tree, dashed: true },
              { label: '数据绑定', color: FLOW_COLORS.primary, dashed: false },
              { label: '事件触发', color: FLOW_COLORS.trigger, dashed: false },
              { label: '引用变量', color: FLOW_COLORS.ref, dashed: true },
              { label: '读取数据', color: FLOW_COLORS.apiref, dashed: true },
              ...(props.mode === 'data-mapping'
                ? [{ label: '字段未命中', color: FLOW_COLORS.danger, dashed: true }]
                : []),
            ];

      return (
        <ElDialog
          modelValue={props.modelValue}
          onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
          fullscreen
          title={modeMeta.title}
          width="100%"
          class={[dialogClass, flowSkin]}
          destroyOnClose
          v-slots={{
            header: () => (
              <div class={headerContent}>
                <span class={headerIcon}>{h(ModeIcon, { size: 17, strokeWidth: 1.9 })}</span>
                <div class={headerText}>
                  <div class={headerTitle}>{modeMeta.title}</div>
                  <div class={headerDesc}>{modeMeta.description}</div>
                </div>
              </div>
            ),
          }}
        >
          <FlowToolbar
            canUndo={canUndo}
            canRedo={canRedo}
            nodeCount={nodes.value.length}
            edgeCount={edges.value.length}
            mode={props.mode}
            readonly={isReadonly.value}
            regenerable={props.mode === 'page-overview' || props.mode === 'data-mapping'}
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
                nodesConnectable={editable.value && props.mode !== 'data-mapping'}
              >
                <Controls />
                <MiniMap pannable zoomable />
              </VueFlow>

              {/* 连线箭头 marker：url(#id) 由各构建器生成的边引用（fill 用 CSS 声明，presentation 属性不认 var()） */}
              <svg style={{ position: 'absolute', width: 0, height: 0 }}>
                <defs>
                  {EDGE_MARKERS.map((marker) => (
                    <marker
                      key={marker.id}
                      id={marker.id}
                      viewBox="0 0 10 10"
                      refX="10"
                      refY="5"
                      markerWidth="5"
                      markerHeight="5"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 0 L 10 5 L 0 10 z" style={{ fill: marker.color }} />
                    </marker>
                  ))}
                </defs>
              </svg>

              {legendEntries.length ? (
                <div class={legend}>
                  {legendEntries.map((entry) => (
                    <span class={legendItem} key={entry.label}>
                      <span
                        style={{
                          width: '16px',
                          height: '0',
                          borderTop: `2px ${entry.dashed ? 'dashed' : 'solid'} ${entry.color}`,
                        }}
                      />
                      {entry.label}
                    </span>
                  ))}
                </div>
              ) : null}

              {(props.mode === 'page-overview' || props.mode === 'data-mapping') && !nodes.value.length ? (
                <div class={emptyCard}>
                  <PanelEmpty
                    icon={MousePointerClick}
                    title="暂无可展示的数据流"
                    hint={
                      props.mode === 'data-mapping'
                        ? '当前页面还没有组件或数据源，先在编辑器里绑定数据后再查看字段映射'
                        : '当前页面还没有组件、数据源或变量，先在编辑器里搭建页面再打开总览'
                    }
                  />
                </div>
              ) : null}
            </div>

            {props.mode === 'page-overview' ? (
              <OverviewPropertyPanel node={selectedNode.value} nodes={nodes.value} edges={edges.value} />
            ) : props.mode === 'data-mapping' ? (
              <MappingPropertyPanel
                node={selectedNode.value}
                nodes={nodes.value}
                edges={edges.value}
                apiFields={apiFields.value}
                onSelect={onPanelSelect}
                onEditField={(payload: { compId: string; slotKey: string; field: string }) =>
                  setMappingField(payload.compId, payload.slotKey, payload.field)
                }
                onUnbind={(payload: { compId: string; slotKey: string }) =>
                  removeMappingByKey(payload.compId, payload.slotKey)
                }
              />
            ) : (
              <NodePropertyPanel node={selectedNode.value} onUpdate={handleNodeUpdate} />
            )}
          </div>
        </ElDialog>
      );
    };
  },
});
