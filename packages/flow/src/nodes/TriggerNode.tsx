import { defineComponent } from 'vue';
import { Handle, Position } from '@vue-flow/core';
import { css } from '@emotion/css';

const container = css({
  padding: '10px 16px',
  borderRadius: '8px',
  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
  color: '#fff',
  fontSize: '13px',
  fontWeight: 600,
  minWidth: '120px',
  textAlign: 'center',
  boxShadow: '0 2px 8px rgba(102, 126, 234, 0.4)',
  cursor: 'grab',
  userSelect: 'none',
});
const label = css({ fontSize: '12px', opacity: 0.85, marginTop: '2px' });

export default defineComponent({
  name: 'TriggerNode',
  props: { data: { type: Object, required: true } },
  setup(props) {
    return () => (
      <div class={container}>
        <div>{props.data.icon || '⚡'} {props.data.label}</div>
        {props.data.config?.nickName ? <div class={label}>{props.data.config.nickName}</div> : null}
        <Handle type="source" position={Position.Right} style={{ width: '10px', height: '10px', background: '#fff', border: '2px solid #667eea' }} />
      </div>
    );
  },
});
