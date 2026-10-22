import { defineComponent } from 'vue';
import { Handle, Position } from '@vue-flow/core';
import { RenderIcon } from '@free-code/icons';
import { COMP_PORT_DEFS } from '../utils/ports';
import { FLOW_COLORS, soft } from '../utils/flowColors';
import {
  FLOW_NODE_CARD_CLASS,
  nodeCard,
  nodeHead,
  nodeIconChip,
  nodeMeta,
  nodeName,
  nodeTag,
  nodeEventTag,
  nodeHandleStyle,
  handleOffsetStyle,
} from './card';

const POS_BY_SIDE = {
  top: Position.Top,
  bottom: Position.Bottom,
  left: Position.Left,
  right: Position.Right,
} as const;

export default defineComponent({
  name: 'ComponentNode',
  props: { data: { type: Object, required: true } },
  setup(props) {
    return () => {
      const accent: string = props.data.accent || FLOW_COLORS.leafAccent;
      const icon: string = props.data.icon || 'lucide:blocks';
      const triggers: string[] = Array.isArray(props.data.config?.triggers) ? props.data.config.triggers : [];
      // 构建器按「本组件实际用到哪些语义端口」下发，只渲染被连线引用的端口，保持节点干净
      const handleIds: string[] = Array.isArray(props.data.handles) ? props.data.handles : ['tree-in', 'tree-out'];
      // data-mapping 模式：结构化组件底部展开的字段级手柄（每槽位一个，错位分布）
      const handleSpots: Array<{
        id: string;
        side: 'top' | 'bottom' | 'left' | 'right';
        offsetPct: string;
        color: string;
      }> = Array.isArray(props.data.handleSpots) ? props.data.handleSpots : [];
      return (
        /* 固定 196px：buildPageOverview 的锚点 / 树右缘按这个宽度推导 */
        <div class={[nodeCard, FLOW_NODE_CARD_CLASS]} style={{ borderLeftColor: accent, width: '196px' }}>
          {handleIds.map((handleId) => {
            const portDef = COMP_PORT_DEFS[handleId];
            if (!portDef) return null;
            return (
              <Handle
                key={handleId}
                id={handleId}
                type={portDef.type}
                position={POS_BY_SIDE[portDef.side]}
                style={{
                  ...nodeHandleStyle(portDef.color),
                  ...handleOffsetStyle(portDef.side, portDef.offset),
                }}
              />
            );
          })}
          {handleSpots.map((spot) => (
            <Handle
              key={spot.id}
              id={spot.id}
              type="target"
              position={POS_BY_SIDE[spot.side]}
              style={{
                ...nodeHandleStyle(spot.color),
                ...handleOffsetStyle(spot.side, spot.offsetPct),
              }}
            />
          ))}
          <div class={nodeHead}>
            <span class={nodeIconChip} style={{ background: soft(accent), color: accent }}>
              <RenderIcon icon={icon} size={13} />
            </span>
            <span class={nodeName}>{props.data.label}</span>
          </div>
          <div class={nodeMeta}>
            {props.data.config?.type ? <span class={nodeTag}>{props.data.config.type}</span> : null}
            {triggers.slice(0, 2).map((trigger) => (
              <span class={nodeEventTag} key={trigger}>
                <RenderIcon icon="lucide:zap" size={9} />
                {trigger}
              </span>
            ))}
          </div>
        </div>
      );
    };
  },
});
