import { defineComponent } from 'vue';
import { getBezierPath, EdgeLabelRenderer } from '@vue-flow/core';
import { css } from '@emotion/css';
import { FLOW_COLORS, soft } from '../utils/flowColors';

const labelClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  padding: '1px 7px',
  borderRadius: '9999px',
  border: `1px solid ${soft(FLOW_COLORS.success, 45)}`,
  background: 'var(--background-color-white)',
  color: FLOW_COLORS.success,
  fontSize: '10.5px',
  lineHeight: '16px',
  fontWeight: 600,
  boxShadow: 'var(--shadow-sm)',
  whiteSpace: 'nowrap',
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
            marker-end="url(#arrow-success)"
            style={{ stroke: FLOW_COLORS.success, strokeWidth: 2 }}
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
              成功
            </div>
          </EdgeLabelRenderer>
        </>
      );
    };
  },
});
