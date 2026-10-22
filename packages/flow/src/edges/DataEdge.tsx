import { defineComponent } from 'vue';
import { getBezierPath } from '@vue-flow/core';
import { keyframes } from '@emotion/css';
import { FLOW_COLORS } from '../utils/flowColors';

/** 沿路径流动的虚线：数据流向一眼可见 */
const flowDash = keyframes({
  to: { strokeDashoffset: '-24' },
});

export default defineComponent({
  name: 'DataEdge',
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
      const [pathData] = getBezierPath({
        sourceX: props.sourceX!,
        sourceY: props.sourceY!,
        targetX: props.targetX!,
        targetY: props.targetY!,
        sourcePosition: props.sourcePosition as any,
        targetPosition: props.targetPosition as any,
      });
      return (
        <path
          d={pathData}
          fill="none"
          marker-end="url(#arrow-data)"
          style={{
            stroke: FLOW_COLORS.primary,
            strokeWidth: 1.8,
            strokeDasharray: '6 4',
            animation: `${flowDash} 1s linear infinite`,
          }}
        />
      );
    };
  },
});
