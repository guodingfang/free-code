import { defineComponent } from 'vue';
import { Handle, Position } from '@vue-flow/core';
import { RenderIcon } from '@free-code/icons';
import { COMP_PORT_DEFS } from '../utils/ports';
import { nCard, nHead, nIconChip, nMeta, nName, nTag, nEvtTag, nodeHandleStyle, handleOffsetStyle } from './card';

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
      const accent: string = props.data.accent || '#0ea5e9';
      const icon: string = props.data.icon || 'lucide:blocks';
      const triggers: string[] = Array.isArray(props.data.config?.triggers) ? props.data.config.triggers : [];
      // 构建器按「本组件实际用到哪些语义端口」下发，只渲染被连线引用的端口，保持节点干净
      const handleIds: string[] = Array.isArray(props.data.handles) ? props.data.handles : ['tree-in', 'tree-out'];
      return (
        <div class={nCard} style={{ borderLeftColor: accent, minWidth: '128px', maxWidth: '190px' }}>
          {handleIds.map((hid) => {
            const def = COMP_PORT_DEFS[hid];
            if (!def) return null;
            return (
              <Handle
                key={hid}
                id={hid}
                type={def.type}
                position={POS_BY_SIDE[def.side]}
                style={{
                  ...nodeHandleStyle(def.color),
                  ...handleOffsetStyle(def.side, def.offset),
                }}
              />
            );
          })}
          <div class={nHead}>
            <span class={nIconChip} style={{ background: accent }}>
              <RenderIcon icon={icon} size={12} />
            </span>
            <span class={nName}>{props.data.label}</span>
          </div>
          <div class={nMeta}>
            {props.data.config?.type ? <span class={nTag}>{props.data.config.type}</span> : null}
            {triggers.slice(0, 2).map((t) => (
              <span class={nEvtTag} key={t}>
                ⚡ {t}
              </span>
            ))}
          </div>
        </div>
      );
    };
  },
});
