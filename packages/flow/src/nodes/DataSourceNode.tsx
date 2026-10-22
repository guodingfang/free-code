import { defineComponent } from 'vue';
import { Handle, Position } from '@vue-flow/core';
import { css } from '@emotion/css';
import { RenderIcon } from '@free-code/icons';
import { SOURCE_TYPE_COLORS, SOURCE_STATUS_COLORS } from '../types';
import { FLOW_COLORS, soft } from '../utils/flowColors';
import { FLOW_NODE_CARD_CLASS, nodeCard, nodeHead, nodeIconChip, nodeName, nodeSubText, nodeHandleStyle } from './card';

// DataSourceNode 专属的小装饰（其余节点未用到，留在此处而非卡片基座）
const statusRow = css({
  display: 'flex',
  alignItems: 'center',
  gap: '5px',
  marginTop: '4px',
  fontSize: '10.5px',
  lineHeight: '16px',
  color: 'var(--foreground-color-secondary)',
});
const statusDot = css({ width: '6px', height: '6px', borderRadius: '50%', display: 'inline-block', flexShrink: '0' });
const kindTag = css({
  fontSize: '10.5px',
  borderRadius: '4px',
  padding: '0 5px',
  display: 'inline-block',
  lineHeight: '16px',
  whiteSpace: 'nowrap',
});
const urlLine = css({
  fontFamily: 'var(--font-family-mono)',
  fontSize: '10px',
  color: 'var(--foreground-color-disabled)',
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
      const config = props.data.config || {};
      const sourceType: string = props.data.sourceType || 'api';
      const accent = SOURCE_TYPE_COLORS[sourceType] || FLOW_COLORS.primary;
      const icon: string = props.data.icon || 'lucide:database';
      const status = SOURCE_STATUS_COLORS[props.data.status || ''] ? props.data.status : '';
      // side: 'left' → 变量/字典泳道（数据向右提供给组件）；'right' → 接口列（数据向左、接收事件）
      const side: string = config.side === 'left' ? 'left' : 'right';
      return (
        <div class={[nodeCard, FLOW_NODE_CARD_CLASS]} style={{ borderLeftColor: accent, width: '196px' }}>
          {side === 'left' ? (
            /* 左侧泳道（变量/字典）：数据输出在右 → 组件左侧 data-in */
            <Handle
              id="data-out"
              type="source"
              position={Position.Right}
              style={{ ...nodeHandleStyle(accent), top: '30%' }}
            />
          ) : (
            <>
              {/* 右侧接口列：数据输出在左 → 组件右侧/顶边/底边 data-in* */}
              <Handle
                id="data-out"
                type="source"
                position={Position.Left}
                style={{ ...nodeHandleStyle(accent), top: '30%' }}
              />
              {/* 事件触发输入：组件事件 → 接口（仅当接口被某个组件事件触发时渲染） */}
              {config.needTriggerIn ? (
                <Handle
                  id="trigger-in"
                  type="target"
                  position={Position.Left}
                  style={{ ...nodeHandleStyle(FLOW_COLORS.trigger), top: '72%' }}
                />
              ) : null}
            </>
          )}
          <div class={nodeHead}>
            <span class={nodeIconChip} style={{ background: soft(accent), color: accent }}>
              <RenderIcon icon={icon} size={13} />
            </span>
            <span class={nodeName}>{props.data.label}</span>
          </div>
          {config.kindLabel || status ? (
            <div class={statusRow}>
              {config.kindLabel ? (
                <span class={kindTag} style={{ background: soft(accent), color: accent }}>
                  {config.kindLabel}
                </span>
              ) : null}
              {status ? (
                <>
                  <span class={statusDot} style={{ background: SOURCE_STATUS_COLORS[status] }} />
                  <span>{statusText(status)}</span>
                </>
              ) : null}
            </div>
          ) : null}
          {config.autoLoad ? (
            <div class={nodeSubText}>
              <RenderIcon icon="lucide:zap" size={9} />
              自动加载
            </div>
          ) : null}
          {config.urlLine ? <div class={[nodeSubText, urlLine]}>{config.urlLine}</div> : null}
        </div>
      );
    };
  },
});
