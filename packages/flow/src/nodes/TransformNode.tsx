import { defineComponent } from 'vue';
import { Handle, Position } from '@vue-flow/core';
import { RenderIcon } from '@free-code/icons';
import { FLOW_COLORS, soft } from '../utils/flowColors';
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

const TRANSFORM_COLOR = FLOW_COLORS.trigger;

export default defineComponent({
  name: 'TransformNode',
  props: { data: { type: Object, required: true } },
  setup(props) {
    return () => {
      // 兼容历史数据里的 emoji 图标：RenderIcon 只认 iconify 名 / 组件引用
      const rawIcon: unknown = props.data.icon;
      const icon = typeof rawIcon === 'string' && rawIcon.includes(':') ? rawIcon : 'lucide:shuffle';
      return (
        <div class={[nodeCard, FLOW_NODE_CARD_CLASS]} style={{ borderLeftColor: TRANSFORM_COLOR, minWidth: '160px' }}>
          <Handle type="target" position={Position.Left} style={nodeHandleStyle(TRANSFORM_COLOR)} />
          <div class={nodeHead}>
            <span class={nodeIconChip} style={{ background: soft(TRANSFORM_COLOR), color: TRANSFORM_COLOR }}>
              <RenderIcon icon={icon} size={13} />
            </span>
            <span class={nodeName}>{props.data.label}</span>
          </div>
          {props.data.config?.transformType ? (
            <div class={nodeMeta}>
              <span class={nodeTag}>{props.data.config.transformType}</span>
            </div>
          ) : null}
          <Handle type="source" position={Position.Right} style={nodeHandleStyle(TRANSFORM_COLOR)} />
        </div>
      );
    };
  },
});
