import { css } from '@emotion/css';

/**
 * 节点卡片共享样式 —— 流程编辑器四种节点的「卡片语言」唯一出处。
 *
 * page-overview（ComponentNode / DataSourceNode）与 event-chain（TriggerNode / ActionNode）
 * 统一渲染为同一套浅色卡片：白底 + 1px 边框 + 左侧 3px 语义色条 + 20px 圆角图标块 + 标题行，
 * 语义信息放在 meta 行。各节点差异（语义色、图标、宽度、meta 内容）全部由调用方注入，
 * 避免同一种节点在不同模式下维护两套视觉。
 *
 * 尺寸约定：
 * - 卡片宽度（minWidth/maxWidth）由调用方以内联样式控制 —— 页面总览的布局推导依赖固定盒宽，
 *   事件链节点则可放开 maxWidth 按内容自适应。
 * - 端口统一为 6px 白底小圆点 + 1.5px 语义色环（见 nodeHandleStyle），贴合细线不喧宾。
 */

/** 卡片容器（左侧 3px 色条颜色由 style.borderLeftColor 注入） */
export const nodeCard = css({
  background: 'var(--el-bg-color-overlay)',
  borderRadius: '8px',
  boxShadow: '0 1px 4px rgba(0, 0, 0, 0.12)',
  fontSize: '13px',
  color: 'var(--el-text-color-primary)',
  padding: '6px 10px',
  cursor: 'grab',
  userSelect: 'none',
  border: '1px solid var(--el-border-color)',
  borderLeftWidth: '3px',
});

/** 头行：图标块 + 标题 */
export const nodeHead = css({
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  lineHeight: '22px',
});

/** 20px 圆角图标块（白字），背景色 = 节点语义色，由内联 background 注入 */
export const nodeIconChip = css({
  width: '20px',
  height: '20px',
  flexShrink: '0',
  borderRadius: '6px',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: '#fff',
});

/** 卡片标题（单行省略） */
export const nodeName = css({
  flex: '1',
  minWidth: '0',
  fontWeight: 600,
  fontSize: '12px',
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
});

/** meta 行：小标签 / 状态，允许换行 */
export const nodeMeta = css({
  display: 'flex',
  alignItems: 'center',
  gap: '4px',
  marginTop: '2px',
  lineHeight: '16px',
  flexWrap: 'wrap',
});

/** meta 行里的次级信息行（单行省略的小字） */
export const nodeSubText = css({
  fontSize: '10px',
  color: 'var(--el-text-color-secondary)',
  lineHeight: '16px',
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
});

/** 中性小标签（组件类型等） */
export const nodeTag = css({
  fontSize: '10px',
  color: 'var(--el-text-color-secondary)',
  background: 'var(--el-fill-color)',
  borderRadius: '4px',
  padding: '0 4px',
  display: 'inline-block',
});

/** 事件小标签（琥珀色，与触发连线 #e6a23c 呼应） */
export const nodeEventTag = css({
  fontSize: '10px',
  color: '#b88230',
  background: 'rgba(230, 162, 60, 0.16)',
  borderRadius: '4px',
  padding: '0 4px',
  display: 'inline-block',
});

/** 端口小圆点（6px 白底 + 1.5px 语义色环），全部节点统一规格 */
export const nodeHandleStyle = (color: string): Record<string, string> => ({
  width: '6px',
  height: '6px',
  background: '#fff',
  border: `1.5px solid ${color}`,
});

/** 端口沿吸附边偏移：左右边设 top 百分比，上下边设 left 百分比 */
export const handleOffsetStyle = (side: string, offset: string): Record<string, string> =>
  side === 'left' || side === 'right' ? { top: offset } : { left: offset };
