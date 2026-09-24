import { defineComponent } from 'vue';
import { Handle, Position } from '@vue-flow/core';
import { css } from '@emotion/css';

const container = css({
  padding: '10px 16px',
  borderRadius: '8px',
  background: '#e67e22',
  color: '#fff',
  fontSize: '13px',
  fontWeight: 500,
  minWidth: '120px',
  textAlign: 'center',
  boxShadow: '0 2px 6px rgba(230, 126, 34, 0.3)',
  cursor: 'grab',
  userSelect: 'none',
});
const subText = css({ fontSize: '11px', opacity: 0.85, marginTop: '2px' });

export default defineComponent({
  name: 'TransformNode',
  props: { data: { type: Object, required: true } },
  setup(props) {
    return () => (
      <div class={container}>
        <Handle type="target" position={Position.Left} style={{ width: '10px', height: '10px', background: '#fff', border: '2px solid #e67e22' }} />
        <div>{props.data.icon || '🔄'} {props.data.label}</div>
        {props.data.config?.transformType ? <div class={subText}>{props.data.config.transformType}</div> : null}
        <Handle type="source" position={Position.Right} style={{ width: '10px', height: '10px', background: '#fff', border: '2px solid #e67e22' }} />
      </div>
    );
  },
});
