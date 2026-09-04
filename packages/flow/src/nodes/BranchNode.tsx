import { defineComponent } from 'vue';
import { Handle, Position } from '@vue-flow/core';
import { css } from '@emotion/css';

const container = css({
  width: '80px',
  height: '80px',
  transform: 'rotate(45deg)',
  background: '#f39c12',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  boxShadow: '0 2px 6px rgba(243, 156, 18, 0.3)',
  cursor: 'grab',
  userSelect: 'none',
});
const inner = css({
  transform: 'rotate(-45deg)',
  color: '#fff',
  fontSize: '12px',
  fontWeight: 600,
  textAlign: 'center',
});

export default defineComponent({
  name: 'BranchNode',
  props: { data: { type: Object, required: true } },
  setup(props) {
    return () => (
      <div class={container}>
        <Handle type="target" position={Position.Left} style={{ width: '10px', height: '10px', background: '#fff', border: '2px solid #f39c12', left: '-5px' }} />
        <div class={inner}>{props.data.label || '分支'}</div>
        {/* success: right side */}
        <Handle id="success" type="source" position={Position.Right} style={{ width: '10px', height: '10px', background: '#67c23a', border: '2px solid #fff', right: '-5px', top: '30%' }} />
        {/* fail: bottom side */}
        <Handle id="fail" type="source" position={Position.Bottom} style={{ width: '10px', height: '10px', background: '#f56c6c', border: '2px solid #fff', bottom: '-5px', left: '30%' }} />
      </div>
    );
  },
});
