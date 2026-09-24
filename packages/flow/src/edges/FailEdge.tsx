import { defineComponent } from 'vue';
import { getBezierPath, EdgeLabelRenderer } from '@vue-flow/core';
import { css } from '@emotion/css';

const labelBg = css({
  background: '#f56c6c',
  color: '#fff',
  padding: '2px 8px',
  borderRadius: '10px',
  fontSize: '11px',
  fontWeight: 600,
});

export default defineComponent({
  name: 'FailEdge',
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
          <path
            d={pathData}
            fill="none"
            stroke="#f56c6c"
            stroke-width="2"
            stroke-dasharray="6 3"
            marker-end="url(#arrow-fail)"
          />
          <EdgeLabelRenderer>
            <div
              class={labelBg}
              style={{
                position: 'absolute',
                transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
                pointerEvents: 'all',
              }}
            >
              失败
            </div>
          </EdgeLabelRenderer>
        </>
      );
    };
  },
});
