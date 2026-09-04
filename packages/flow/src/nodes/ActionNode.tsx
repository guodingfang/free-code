import { defineComponent } from 'vue';
import { Handle, Position } from '@vue-flow/core';
import { css } from '@emotion/css';
import { ACTION_TYPE_COLORS, ACTION_TYPE_LABELS } from '../types';

const container = css({
  padding: '10px 16px',
  borderRadius: '8px',
  color: '#fff',
  fontSize: '13px',
  fontWeight: 500,
  minWidth: '140px',
  textAlign: 'center',
  boxShadow: '0 2px 6px rgba(0,0,0,0.15)',
  cursor: 'grab',
  userSelect: 'none',
  transition: 'transform 0.15s, box-shadow 0.15s',
  '&:hover': { transform: 'translateY(-1px)', boxShadow: '0 4px 12px rgba(0,0,0,0.2)' },
});
const typeLabel = css({ fontSize: '11px', opacity: 0.85, marginTop: '2px' });

export default defineComponent({
  name: 'ActionNode',
  props: { data: { type: Object, required: true } },
  setup(props) {
    const bgColor = ACTION_TYPE_COLORS[props.data.actionType || ''] || '#606266';
    const typeName = ACTION_TYPE_LABELS[props.data.actionType || ''] || props.data.actionType;

    return () => (
      <div class={container} style={{ background: bgColor }}>
        <Handle type="target" position={Position.Left} style={{ width: '10px', height: '10px', background: '#fff', border: `2px solid ${bgColor}` }} />
        <div>{props.data.icon || '⚙️'} {props.data.label}</div>
        <div class={typeLabel}>{typeName}</div>
        <Handle type="source" position={Position.Right} style={{ width: '10px', height: '10px', background: '#fff', border: `2px solid ${bgColor}` }} />
      </div>
    );
  },
});
