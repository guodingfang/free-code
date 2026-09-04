import { defineComponent } from 'vue';
import { Handle, Position } from '@vue-flow/core';
import { css } from '@emotion/css';
import { RenderIcon } from '@free-code/icons';
import { SOURCE_TYPE_COLORS, SOURCE_STATUS_COLORS } from '../types';

const card = css({
  background: 'var(--el-bg-color-overlay)',
  borderRadius: '8px',
  boxShadow: '0 1px 4px rgba(0, 0, 0, 0.12)',
  fontSize: '13px',
  color: 'var(--el-text-color-primary)',
  padding: '6px 10px',
  minWidth: '178px',
  maxWidth: '210px',
  cursor: 'grab',
  userSelect: 'none',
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
const sub = css({
  fontSize: '10px',
  color: 'var(--el-text-color-secondary)',
  lineHeight: '16px',
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
});
const statusRow = css({ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '10px', lineHeight: '16px' });
const statusDot = css({ width: '8px', height: '8px', borderRadius: '50%', display: 'inline-block' });
const kindTag = css({
  fontSize: '10px',
  borderRadius: '4px',
  padding: '0 4px',
  color: '#fff',
  display: 'inline-block',
  lineHeight: '16px',
});

export default defineComponent({
  name: 'DataSourceNode',
  props: { data: { type: Object, required: true } },
  setup(props) {
    const statusText = (status: string): string => {
      if (status === 'loading') return '加载中';
      if (status === 'error') return '加载失败';
      if (status === 'success') return '已加载';
      return '未加载';
    };

    return () => {
      const cfg = props.data.config || {};
      const sourceType: string = props.data.sourceType || 'api';
      const accent = SOURCE_TYPE_COLORS[sourceType] || '#409eff';
      const icon: string = props.data.icon || 'lucide:database';
      const status = SOURCE_STATUS_COLORS[props.data.status || ''] ? props.data.status : '';
      // side: 'left' → 变量/字典泳道（数据向右提供给组件）；'right' → 接口列（数据向左、接收事件）
      const side: string = cfg.side === 'left' ? 'left' : 'right';
      return (
        <div class={card} style={{ borderLeftColor: accent }}>
          {side === 'left' ? (
            /* 左侧泳道（变量/字典）：数据输出在右 → 组件左侧 data-in */
            <Handle
              id="data-out"
              type="source"
              position={Position.Right}
              style={{ width: '9px', height: '9px', background: '#fff', border: `2px solid ${accent}`, top: '30%' }}
            />
          ) : (
            <>
              {/* 右侧接口列：数据输出在左 → 组件右侧/顶边/底边 data-in* */}
              <Handle
                id="data-out"
                type="source"
                position={Position.Left}
                style={{ width: '9px', height: '9px', background: '#fff', border: `2px solid ${accent}`, top: '30%' }}
              />
              {/* 事件触发输入：组件事件 → 接口（仅当接口被某个组件事件触发时渲染） */}
              {cfg.needTriggerIn ? (
                <Handle
                  id="trigger-in"
                  type="target"
                  position={Position.Left}
                  style={{ width: '9px', height: '9px', background: '#fff', border: '2px solid #e6a23c', top: '72%' }}
                />
              ) : null}
            </>
          )}
          <div class={head}>
            <span class={iconChip} style={{ background: accent }}>
              <RenderIcon icon={icon} size={12} />
            </span>
            <span class={name}>{props.data.label}</span>
          </div>
          <div class={statusRow}>
            {cfg.kindLabel ? (
              <span class={kindTag} style={{ background: accent }}>
                {cfg.kindLabel}
              </span>
            ) : null}
            {status ? (
              <>
                <span class={statusDot} style={{ background: SOURCE_STATUS_COLORS[status] }} />
                <span>{statusText(status)}</span>
              </>
            ) : null}
          </div>
          {cfg.autoLoad ? <div class={sub}>⚡ 自动加载</div> : null}
          {cfg.urlLine ? <div class={sub}>{cfg.urlLine}</div> : null}
        </div>
      );
    };
  },
});
