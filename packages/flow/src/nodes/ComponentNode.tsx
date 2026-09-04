import { defineComponent } from 'vue';
import { Handle, Position } from '@vue-flow/core';
import { css } from '@emotion/css';
import { RenderIcon } from '@free-code/icons';
import { COMP_PORT_DEFS } from '../utils/ports';

const card = css({
  background: 'var(--el-bg-color-overlay)',
  borderRadius: '8px',
  boxShadow: '0 1px 4px rgba(0, 0, 0, 0.12)',
  fontSize: '13px',
  color: 'var(--el-text-color-primary)',
  padding: '6px 10px',
  minWidth: '128px',
  maxWidth: '190px',
  cursor: 'grab',
  userSelect: 'none',
  // 左侧 3px 语义强调条（容器紫 / 叶子青），颜色由 data.accent 注入
  border: '1px solid var(--el-border-color)',
  borderLeftWidth: '3px',
});
const head = css({ display: 'flex', alignItems: 'center', gap: '6px', lineHeight: '22px' });
const iconChip = css({
  width: '20px',
  height: '20px',
  flexShrink: '0',
  borderRadius: '6px',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: '#fff',
});
const name = css({
  flex: '1',
  minWidth: '0',
  fontWeight: 600,
  fontSize: '12px',
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
});
const meta = css({
  display: 'flex',
  alignItems: 'center',
  gap: '4px',
  marginTop: '2px',
  lineHeight: '16px',
  flexWrap: 'wrap',
});
const typeTag = css({
  fontSize: '10px',
  color: 'var(--el-text-color-secondary)',
  background: 'var(--el-fill-color)',
  borderRadius: '4px',
  padding: '0 4px',
});
const evtTag = css({
  fontSize: '10px',
  color: '#b88230',
  background: 'rgba(230, 162, 60, 0.16)',
  borderRadius: '4px',
  padding: '0 4px',
});

const POS_BY_SIDE = {
  top: Position.Top,
  bottom: Position.Bottom,
  left: Position.Left,
  right: Position.Right,
} as const;

/** 端口沿吸附边偏移：左右边设 top 百分比，上下边设 left 百分比 */
const offsetStyle = (side: string, offset: string) =>
  side === 'left' || side === 'right' ? { top: offset } : { left: offset };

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
        <div class={card} style={{ borderLeftColor: accent }}>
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
                  width: '9px',
                  height: '9px',
                  background: '#fff',
                  border: `2px solid ${def.color}`,
                  ...offsetStyle(def.side, def.offset),
                }}
              />
            );
          })}
          <div class={head}>
            <span class={iconChip} style={{ background: accent }}>
              <RenderIcon icon={icon} size={12} />
            </span>
            <span class={name}>{props.data.label}</span>
          </div>
          <div class={meta}>
            {props.data.config?.type ? <span class={typeTag}>{props.data.config.type}</span> : null}
            {triggers.slice(0, 2).map((t) => (
              <span class={evtTag} key={t}>
                ⚡ {t}
              </span>
            ))}
          </div>
        </div>
      );
    };
  },
});
