import { defineComponent } from 'vue';
import { Handle, Position } from '@vue-flow/core';
import { RenderIcon } from '@free-code/icons';
import { ACTION_TYPE_COLORS, ACTION_TYPE_LABELS, getActionTypeIcon } from '../types';
import {
  FLOW_NODE_CARD_CLASS,
  nodeCard,
  nodeHead,
  nodeIconChip,
  nodeMeta,
  nodeName,
  nodeTag,
  nodeHandleStyle,
} from './card';
import { FLOW_COLORS, soft } from '../utils/flowColors';

export default defineComponent({
  name: 'ActionNode',
  props: { data: { type: Object, required: true } },
  setup(props) {
    return () => {
      const actionType: string = props.data.actionType || props.data.config?.type || '';
      const accent: string = ACTION_TYPE_COLORS[actionType] || FLOW_COLORS.muted;
      const typeName: string = ACTION_TYPE_LABELS[actionType] || actionType;
      const icon: string = props.data.icon || getActionTypeIcon(actionType);
      return (
        <div class={[nodeCard, FLOW_NODE_CARD_CLASS]} style={{ borderLeftColor: accent, minWidth: '160px' }}>
          <Handle type="target" position={Position.Left} style={nodeHandleStyle(accent)} />
          <Handle type="source" position={Position.Right} style={nodeHandleStyle(accent)} />
          <div class={nodeHead}>
            <span class={nodeIconChip} style={{ background: soft(accent), color: accent }}>
              <RenderIcon icon={icon} size={13} />
            </span>
            <span class={nodeName}>{props.data.label}</span>
          </div>
          {typeName ? (
            <div class={nodeMeta}>
              <span class={nodeTag}>{typeName}</span>
            </div>
          ) : null}
        </div>
      );
    };
  },
});
