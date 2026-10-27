import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElDialog } from 'element-plus';
import type { FlowMode } from '../../types';
import FlowToolbar from '../FlowToolbar';
import MappingPropertyPanel from '../MappingPropertyPanel';
import NodePropertyPanel from '../NodePropertyPanel';
import OverviewPropertyPanel from '../OverviewPropertyPanel';
import { MODE_META } from './constants';
import { useFlowDialog } from './composables/useFlowDialog';
import DialogHeader from './components/DialogHeader';
import FlowCanvas from './components/FlowCanvas';
import { canvasArea, dialogClass, flowSkin } from './styles';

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
    const flow = useFlowDialog({
      modelValue: () => props.modelValue,
      mode: () => props.mode,
      sourceData: () => props.sourceData,
      readonly: () => props.readonly,
      flowId: () => props.flowId,
      onSave: (payload) => emit('save', payload),
      onClose: () => emit('update:modelValue', false),
    });

    return () => (
      <ElDialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        fullscreen
        title={MODE_META[props.mode].title}
        width="100%"
        class={[dialogClass, flowSkin]}
        destroyOnClose
        v-slots={{
          header: () => <DialogHeader mode={props.mode} />,
        }}
      >
        <FlowToolbar
          canUndo={flow.canUndo.value}
          canRedo={flow.canRedo.value}
          nodeCount={flow.nodes.value.length}
          edgeCount={flow.edges.value.length}
          mode={props.mode}
          readonly={flow.isReadonly.value}
          regenerable={props.mode === 'page-overview' || props.mode === 'data-mapping'}
          onUndo={flow.undo}
          onRedo={flow.redo}
          onFitView={() => flow.fitView({ padding: 0.2 })}
          onSave={flow.handleSave}
          onClose={flow.handleClose}
          onAutoLayout={flow.handleAutoLayout}
          onRegenerate={flow.initFlow}
        />
        <div class={canvasArea}>
          <FlowCanvas
            flowId={props.flowId}
            nodes={flow.nodes.value}
            edges={flow.edges.value}
            mode={props.mode}
            editable={flow.editable.value}
            onUpdateNodes={(nodes: any[]) => (flow.nodes.value = nodes)}
            onUpdateEdges={(edges: any[]) => (flow.edges.value = edges)}
          />

          {props.mode === 'page-overview' ? (
            <OverviewPropertyPanel node={flow.selectedNode.value} nodes={flow.nodes.value} edges={flow.edges.value} />
          ) : props.mode === 'data-mapping' ? (
            <MappingPropertyPanel
              node={flow.selectedNode.value}
              nodes={flow.nodes.value}
              edges={flow.edges.value}
              apiFields={flow.apiFields.value}
              onSelect={(id: string) => flow.onPanelSelect(id)}
              onEditField={(payload: { compId: string; slotKey: string; field: string }) =>
                flow.setMappingField(payload.compId, payload.slotKey, payload.field)
              }
              onUnbind={(payload: { compId: string; slotKey: string }) =>
                flow.removeMappingByKey(payload.compId, payload.slotKey)
              }
            />
          ) : (
            <NodePropertyPanel node={flow.selectedNode.value} onUpdate={flow.handleNodeUpdate} />
          )}
        </div>
      </ElDialog>
    );
  },
});
