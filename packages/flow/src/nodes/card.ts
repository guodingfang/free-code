import { css } from '@emotion/css';
import { FLOW_COLORS } from '../utils/flowColors';

/**
 * 节点卡片共享样式 —— 流程编辑器四种节点的「卡片语言」唯一出处。
 *
 * page-overview（ComponentNode / DataSourceNode）与 event-chain（TriggerNode / ActionNode）
 * 统一渲染为同一套卡片：表面色底 + 1px 细边 + 左侧 3px 语义色条 + 圆角图标块 + 标题行，
 * 语义信息放在 meta 行。各节点差异（语义色、图标、宽度、meta 内容）全部由调用方注入。
 *
 * 尺寸约定：
 * - 卡片宽度（minWidth/maxWidth）由调用方以内联样式控制 —— 页面总览的布局推导依赖固定盒宽，
 *   事件链节点则可放开 maxWidth 按内容自适应。
 * - 卡片高度按 ≈64px 估（buildPageOverview 的 COMPONENT_HEIGHT 依此推导空带），
 *   所以内边距 + 标题行 + meta 行要控制在这个量级。
 * - 端口统一为 8px 表面色小圆点 + 2px 语义色环（见 nodeHandleStyle），贴合细线不喧宾。
 */

/**
 * 稳定类名：Emotion 生成的类名不可预测，弹窗样式表用 `.flow-node-card`
 * 命中卡片的 hover / 选中态（`.vue-flow__node.selected .flow-node-card`）。
 */
export const FLOW_NODE_CARD_CLASS = 'flow-node-card';

/** 卡片容器（左侧 3px 色条颜色由 style.borderLeftColor 注入） */
export const nodeCard = css({
  position: 'relative',
  background: 'var(--background-color-white)',
  borderRadius: '10px',
  boxShadow: 'var(--shadow-sm)',
  fontSize: '13px',
  lineHeight: 1.4,
  color: 'var(--foreground-color)',
  padding: '9px 11px',
  boxSizing: 'border-box',
  cursor: 'grab',
  userSelect: 'none',
  border: '1px solid var(--border-color-light)',
  borderLeftWidth: '3px',
  transition: 'box-shadow .15s ease, border-color .15s ease, background-color .15s ease',
  '&:hover': {
    boxShadow: 'var(--shadow-md)',
  },
});

/** 头行：图标块 + 标题（可带右侧状态） */
export const nodeHead = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  lineHeight: '22px',
  minWidth: 0,
});

/** 22px 圆角图标块：语义色 14% 底 + 语义色描线，浅深色下都比「实心色块 + 白字」耐看 */
export const nodeIconChip = css({
  width: '22px',
  height: '22px',
  flexShrink: '0',
  borderRadius: '7px',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
});

/** 卡片标题（单行省略） */
export const nodeName = css({
  flex: '1',
  minWidth: '0',
  fontWeight: 600,
  fontSize: '12.5px',
  color: 'var(--foreground-color-emphasis)',
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
});

/** meta 行：小标签 / 状态，允许换行 */
export const nodeMeta = css({
  display: 'flex',
  alignItems: 'center',
  gap: '4px',
  marginTop: '4px',
  lineHeight: '16px',
  flexWrap: 'wrap',
});

/** meta 行里的次级信息行（单行省略的小字） */
export const nodeSubText = css({
  display: 'flex',
  alignItems: 'center',
  gap: '3px',
  marginTop: '3px',
  fontSize: '10.5px',
  color: 'var(--foreground-color-secondary)',
  lineHeight: '15px',
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
});

/** 中性小标签（组件类型等） */
export const nodeTag = css({
  fontSize: '10.5px',
  lineHeight: '16px',
  color: 'var(--foreground-color-secondary)',
  background: 'var(--background-color-subtle)',
  borderRadius: '4px',
  padding: '0 5px',
  display: 'inline-block',
  whiteSpace: 'nowrap',
});

/** 事件小标签（琥珀色，与触发连线同色；底色用 14% 半透明，深浅色都成立） */
export const nodeEventTag = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '2px',
  fontSize: '10.5px',
  lineHeight: '16px',
  color: FLOW_COLORS.trigger,
  background: FLOW_COLORS.triggerSoft,
  borderRadius: '4px',
  padding: '0 5px',
  whiteSpace: 'nowrap',
});

/** 端口小圆点（8px 表面色底 + 2px 语义色环），全部节点统一规格 */
export const nodeHandleStyle = (color: string): Record<string, string> => ({
  width: '8px',
  height: '8px',
  background: 'var(--background-color-white)',
  border: `2px solid ${color}`,
});

/** 端口沿吸附边偏移：左右边设 top 百分比，上下边设 left 百分比 */
export const handleOffsetStyle = (side: string, offset: string): Record<string, string> =>
  side === 'left' || side === 'right' ? { top: offset } : { left: offset };
