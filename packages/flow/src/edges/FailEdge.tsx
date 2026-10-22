import { defineComponent } from 'vue';
import { getBezierPath, EdgeLabelRenderer } from '@vue-flow/core';
import { css } from '@emotion/css';
import { FLOW_COLORS, soft } from '../utils/flowColors';

const labelClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  padding: '1px 7px',
  borderRadius: '9999px',
  border: `1px solid ${soft(FLOW_COLORS.danger, 45)}`,
  background: 'var(--background-color-white)',
  color: FLOW_COLORS.danger,
  fontSize: '10.5px',
  lineHeight: '16px',
  fontWeight: 600,
  boxShadow: 'var(--shadow-sm)',
  whiteSpace: 'nowrap',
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
      const [pathData, labelX, labelY] = getBezierPath({
        sourceX: props.sourceX!,
        sourceY: props.sourceY!,
        targetX: props.targetX!,
        targetY: props.targetY!,
        sourcePosition: props.sourcePosition as any,
        targetPosition: props.targetPosition as any,
      });
      return (
        <>
          <path
            d={pathData}
            fill="none"
            marker-end="url(#arrow-fail)"
            style={{ stroke: FLOW_COLORS.danger, strokeWidth: 2, strokeDasharray: '6 3' }}
          />
          <EdgeLabelRenderer>
            <div
              class={labelClass}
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
