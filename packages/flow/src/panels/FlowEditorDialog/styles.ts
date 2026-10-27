import { css } from '@emotion/css';

import '@vue-flow/core/dist/style.css';
import '@vue-flow/core/dist/theme-default.css';
import '@vue-flow/controls/dist/style.css';
import '@vue-flow/minimap/dist/style.css';

/**
 * 全屏弹窗：ElDialog 的 class 会直接落在 `.el-dialog` 节点上（EP dialog-content 根元素），
 * 因此容器级规则用 `&` 命中自身（写 `& .el-dialog` 是后代选择器永远不会生效）。
 * 布局：.el-dialog(100% 高度 flex column) → header(定高) + body(flex:1) → canvasArea(flex:1) → flowWrap(flex:1)。
 * 每层 flex 子项都要 min-height:0，否则内容会把弹窗撑高而不是填满。
 */
export const dialogClass = css({
  display: 'flex',
  flexDirection: 'column',
  width: '100%',
  maxWidth: '100%',
  height: '100%',
  maxHeight: '100%',
  margin: '0 !important',
  padding: '0 !important',
  borderRadius: '0',
  overflow: 'hidden !important',
  background: 'var(--background-color)',
  '& .el-dialog__header': {
    flex: '0 0 auto',
    minHeight: '0',
    display: 'flex',
    alignItems: 'center',
    height: '64px',
    padding: '0 56px 0 16px',
    margin: '0',
    borderBottom: '1px solid var(--border-color-light)',
    background: 'var(--background-color-white)',
    cursor: 'default',
  },
  '& .el-dialog__headerbtn': {
    top: '0',
    right: '0',
    height: '64px',
    width: '48px',
    '& .el-dialog__close': { fontSize: '18px', color: 'var(--foreground-color-secondary)' },
    '&:hover .el-dialog__close': { color: 'var(--primary-color)' },
    '&:focus-visible': { outline: '2px solid var(--border-color-focus)', outlineOffset: '-2px' },
  },
  '& .el-dialog__body': {
    flex: '1 1 auto',
    minHeight: '0',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    padding: '0',
    color: 'var(--foreground-color)',
  },
});

export const headerContent = css({ display: 'flex', alignItems: 'center', gap: '10px', minWidth: '0' });

export const headerIcon = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '32px',
  height: '32px',
  flexShrink: '0',
  borderRadius: '9px',
  background: 'color-mix(in srgb, var(--primary-color) 12%, transparent)',
  color: 'var(--primary-color)',
});

export const headerText = css({ display: 'flex', flexDirection: 'column', gap: '1px', minWidth: '0' });

export const headerTitle = css({
  fontSize: '14px',
  fontWeight: 600,
  lineHeight: '20px',
  color: 'var(--foreground-color-emphasis)',
});

export const headerDesc = css({
  fontSize: '11.5px',
  lineHeight: '16px',
  color: 'var(--foreground-color-secondary)',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

export const canvasArea = css({
  flex: '1 1 auto',
  minHeight: '0',
  minWidth: '0',
  display: 'flex',
  overflow: 'hidden',
  background: 'var(--background-color-emphasis)',
});

export const flowWrap = css({
  flex: '1 1 auto',
  minWidth: '0',
  minHeight: '0',
  position: 'relative',
  overflow: 'hidden',
  // 主题自适应点阵网格（替代 @vue-flow/background：其 fill 走 SVG 属性，CSS var 不生效）
  backgroundImage:
    'radial-gradient(color-mix(in srgb, var(--foreground-color) 13%, transparent) 1px, transparent 1.4px)',
  backgroundSize: '18px 18px',
  '& > .vue-flow': { position: 'absolute', top: '0', left: '0', right: '0', bottom: '0' },
  '& .vue-flow__panel': { zIndex: '10' },
});

/** 空态卡片：只挡住中间一小块，不拦截画布拖拽 */
export const emptyCard = css({
  position: 'absolute',
  top: '50%',
  left: '50%',
  transform: 'translate(-50%, -50%)',
  width: '280px',
  borderRadius: '12px',
  border: '1px solid var(--border-color-light)',
  background: 'var(--background-color-white)',
  boxShadow: 'var(--shadow-md)',
  pointerEvents: 'none',
  userSelect: 'none',
});

/** 图例：只读总览 / 字段映射里说明连线语义，浅深色共用一套 token */
export const legend = css({
  position: 'absolute',
  top: '12px',
  left: '12px',
  zIndex: '10',
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '6px 12px',
  maxWidth: '360px',
  padding: '7px 11px',
  borderRadius: '9px',
  border: '1px solid var(--border-color-light)',
  background: 'color-mix(in srgb, var(--background-color-white) 88%, transparent)',
  backdropFilter: 'blur(6px)',
  boxShadow: 'var(--shadow-sm)',
  fontSize: '11px',
  lineHeight: '16px',
  color: 'var(--foreground-color-secondary)',
  pointerEvents: 'none',
  userSelect: 'none',
});

export const legendItem = css({ display: 'inline-flex', alignItems: 'center', gap: '5px', whiteSpace: 'nowrap' });

/**
 * vue-flow 内置控件 / 小地图 / 连线文字都是浅色硬编码，这里统一换成 token 皮肤：
 * 不再区分 html.dark，浅深色由 token 自己切换。
 */
export const flowSkin = css({
  '& .vue-flow__node': { fontFamily: 'var(--font-family-base)' },
  '& .vue-flow__node.dragging .flow-node-card': { cursor: 'grabbing', boxShadow: 'var(--shadow-md)' },
  '& .vue-flow__node.selected .flow-node-card': {
    borderColor: 'var(--primary-color)',
    boxShadow: '0 0 0 2px color-mix(in srgb, var(--primary-color) 18%, transparent), var(--shadow-md)',
  },
  '& .vue-flow__handle': { transition: 'box-shadow .15s ease' },
  '& .vue-flow__handle:hover': {
    boxShadow: '0 0 0 3px color-mix(in srgb, var(--primary-color) 22%, transparent)',
  },
  '& .vue-flow__edge-path': {
    // 事件链的默认边没有内联样式，这里补 token 皮肤；总览边的内联 stroke 会覆盖它
    stroke: 'var(--border-color-strong)',
    strokeWidth: '1.4',
    transition: 'filter .15s ease, stroke .15s ease',
  },
  '& .vue-flow__edge:hover .vue-flow__edge-path': { stroke: 'var(--primary-color)' },
  '& .vue-flow__edge.selected .vue-flow__edge-path': {
    strokeWidth: '2.6 !important',
    filter: 'drop-shadow(0 0 3px color-mix(in srgb, var(--primary-color) 60%, transparent))',
  },
  '& .vue-flow__edge-text': { fill: 'var(--foreground-color-secondary)', fontSize: '11px' },
  '& .vue-flow__edge-textbg': { fill: 'var(--background-color-white)' },
  '& .vue-flow__controls': {
    borderRadius: '9px',
    overflow: 'hidden',
    border: '1px solid var(--border-color-light)',
    boxShadow: 'var(--shadow-sm)',
  },
  '& .vue-flow__controls-button': {
    width: '26px',
    height: '26px',
    background: 'var(--background-color-white)',
    borderBottom: '1px solid var(--border-color-light)',
    color: 'var(--foreground-color-secondary)',
    '&:hover': { background: 'var(--background-color-hover)', color: 'var(--foreground-color-emphasis)' },
  },
  '& .vue-flow__controls-button svg': { fill: 'currentColor', maxWidth: '12px', maxHeight: '12px' },
  '& .vue-flow__minimap': {
    overflow: 'hidden',
    borderRadius: '9px',
    border: '1px solid var(--border-color-light)',
    background: 'var(--background-color-white)',
    boxShadow: 'var(--shadow-sm)',
  },
  '& .vue-flow__minimap-mask': { fill: 'color-mix(in srgb, var(--foreground-color) 7%, transparent)' },
  '& .vue-flow__attribution': { background: 'transparent', color: 'var(--foreground-color-disabled)' },
});
