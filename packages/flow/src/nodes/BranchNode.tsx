import { defineComponent } from 'vue';
import { Handle, Position } from '@vue-flow/core';
import { css } from '@emotion/css';
import { FLOW_COLORS } from '../utils/flowColors';
import { nodeHandleStyle } from './card';

const BRANCH_COLOR = FLOW_COLORS.trigger;

const container = css({
  width: '80px',
  height: '80px',
  transform: 'rotate(45deg)',
  background: 'var(--background-color-white)',
  border: `2px solid ${BRANCH_COLOR}`,
  borderRadius: '4px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  boxShadow: 'var(--shadow-sm)',
  cursor: 'grab',
  userSelect: 'none',
  '&:hover': { boxShadow: 'var(--shadow-md)' },
});
const inner = css({
  transform: 'rotate(-45deg)',
  color: BRANCH_COLOR,
  fontSize: '12px',
  fontWeight: 600,
  textAlign: 'center',
  padding: '0 4px',
});

export default defineComponent({
  name: 'BranchNode',
  props: { data: { type: Object, required: true } },
  setup(props) {
    return () => (
      <div class={container}>
        <Handle type="target" position={Position.Left} style={nodeHandleStyle(BRANCH_COLOR)} />
        <div class={inner}>{props.data.label || '分支'}</div>
        {/* success: right side */}
        <Handle
          id="success"
          type="source"
          position={Position.Right}
          style={{ ...nodeHandleStyle(FLOW_COLORS.success), top: '30%' }}
        />
        {/* fail: bottom side */}
        <Handle
          id="fail"
          type="source"
          position={Position.Bottom}
          style={{ ...nodeHandleStyle(FLOW_COLORS.danger), left: '30%' }}
        />
      </div>
    );
  },
});
