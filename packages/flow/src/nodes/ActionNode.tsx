import { defineComponent } from 'vue';
import { Handle, Position } from '@vue-flow/core';
import { RenderIcon } from '@free-code/icons';
import { ACTION_TYPE_COLORS, ACTION_TYPE_LABELS, getActionTypeIcon } from '../types';
import { nodeCard, nodeHead, nodeIconChip, nodeMeta, nodeName, nodeTag, nodeHandleStyle } from './card';

export default defineComponent({
  name: 'ActionNode',
  props: { data: { type: Object, required: true } },
  setup(props) {
    return () => {
      const actionType: string = props.data.actionType || props.data.config?.type || '';
      const accent: string = ACTION_TYPE_COLORS[actionType] || '#606266';
      const typeName: string = ACTION_TYPE_LABELS[actionType] || actionType;
      const icon: string = getActionTypeIcon(actionType);
      return (
        <div class={nodeCard} style={{ borderLeftColor: accent, minWidth: '140px' }}>
          <Handle type="target" position={Position.Left} style={nodeHandleStyle(accent)} />
          <Handle type="source" position={Position.Right} style={nodeHandleStyle(accent)} />
          <div class={nodeHead}>
            <span class={nodeIconChip} style={{ background: accent }}>
              <RenderIcon icon={icon} size={12} />
            </span>
            <span class={nodeName}>{props.data.label}</span>
          </div>
          <div class={nodeMeta}>
            <span class={nodeTag}>{typeName}</span>
          </div>
        </div>
      );
    };
  },
});
