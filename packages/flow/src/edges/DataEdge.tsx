import { defineComponent } from 'vue';
import { getBezierPath } from '@vue-flow/core';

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
      const path = getBezierPath({
        sourceX: props.sourceX!,
        sourceY: props.sourceY!,
        targetX: props.targetX!,
        targetY: props.targetY!,
        sourcePosition: props.sourcePosition as any,
        targetPosition: props.targetPosition as any,
      });
      const [pathData] = path;
      return (
        <path
          d={pathData}
          fill="none"
          stroke="#409eff"
          stroke-width="2"
          stroke-dasharray="8 4"
          marker-end="url(#arrow-data)"
          style={{ animation: 'dash 1s linear infinite' }}
        />
      );
    };
  },
});
