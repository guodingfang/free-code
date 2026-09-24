import { defineComponent } from 'vue';
import { getBezierPath, EdgeLabelRenderer } from '@vue-flow/core';
import { css } from '@emotion/css';

const labelBg = css({
  background: '#67c23a',
  color: '#fff',
  padding: '2px 8px',
  borderRadius: '10px',
  fontSize: '11px',
  fontWeight: 600,
});

export default defineComponent({
  name: 'SuccessEdge',
  props: {
    id: String,
    sourceX: Number,
    sourceY: Number,
    targetX: Number,
    targetY: Number,
    sourcePosition: String,
    targetPosition: String,
    data: Object,
  },
  setup(props) {
    return () => {
      const path = getBezierPath({
        sourceX: props.sourceX!,
        sourceY: props.sourceY!,
        targetX: props.targetX!,
        targetY: props.targetY!,
        sourcePosition: props.sourcePosition as any,
        targetPosition: props.targetPosition as any,
      });
      const [pathData, labelX, labelY] = path;
      return (
        <>
          <path d={pathData} fill="none" stroke="#67c23a" stroke-width="2" marker-end="url(#arrow-success)" />
          <EdgeLabelRenderer>
            <div
              class={labelBg}
              style={{
                position: 'absolute',
                transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
                pointerEvents: 'all',
              }}
            >
              成功
            </div>
          </EdgeLabelRenderer>
        </>
      );
    };
  },
});
