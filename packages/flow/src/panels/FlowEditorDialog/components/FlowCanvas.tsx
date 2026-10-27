import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { VueFlow } from '@vue-flow/core';
import { Controls } from '@vue-flow/controls';
import { MiniMap } from '@vue-flow/minimap';
import type { FlowMode } from '../../../types';
import { EDGE_MARKERS, legendEntriesFor, nodeTypes } from '../constants';
import { flowWrap } from '../styles';
import EmptyState from './EmptyState';
import FlowLegend from './FlowLegend';

/** 画布：vue-flow 实例 + 箭头 marker + 图例 + 空态 */
export default defineComponent({
  name: 'FlowCanvas',
  props: {
    nodes: { type: Array as PropType<any[]>, required: true },
    edges: { type: Array as PropType<any[]>, required: true },
    mode: { type: String as PropType<FlowMode>, required: true },
    editable: { type: Boolean, required: true },
    flowId: { type: String, required: true },
    onUpdateNodes: { type: Function as PropType<(nodes: any[]) => void>, required: true },
    onUpdateEdges: { type: Function as PropType<(edges: any[]) => void>, required: true },
  },
  setup(props) {
    return () => {
      const legendEntries = legendEntriesFor(props.mode);

      return (
        <div class={flowWrap}>
          <VueFlow
            id={props.flowId}
            nodes={props.nodes}
            onUpdate:nodes={(value: any[]) => props.onUpdateNodes(value)}
            edges={props.edges}
            onUpdate:edges={(value: any[]) => props.onUpdateEdges(value)}
            nodeTypes={nodeTypes}
            fitViewOnInit
            snapToGrid
            snapGrid={[10, 10]}
            defaultEdgeOptions={{ type: 'smoothstep' }}
            nodesDraggable={props.editable || props.mode === 'page-overview'}
            nodesConnectable={props.editable && props.mode !== 'data-mapping'}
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

          {legendEntries.length ? <FlowLegend entries={legendEntries} /> : null}

          {(props.mode === 'page-overview' || props.mode === 'data-mapping') && !props.nodes.length ? (
            <EmptyState mode={props.mode} />
          ) : null}
        </div>
      );
    };
  },
});
