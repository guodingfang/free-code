/**
 * 编辑器视觉层：只用语义 token；EP 内部节点覆盖在 `style/element-plus-skin.css`。
 */

export const hintTextClass = 'text-[12px] leading-[1.6] text-foreground-secondary';

export const tileClass =
  'flex items-center gap-1.5 w-full h-8.5 px-2.25 border border-border-light rounded-lg bg-background-white font-[inherit] text-[12px] leading-4 text-foreground text-left cursor-grab overflow-hidden transition-[border-color,background-color,box-shadow,transform] duration-150 hover:border-[color-mix(in_srgb,var(--primary-color)_45%,var(--border-color-light))] hover:bg-background-subtle hover:shadow-token-sm hover:-translate-y-px [&:hover_.el-tile-icon]:bg-[color-mix(in_srgb,var(--primary-color)_12%,transparent)] [&:hover_.el-tile-icon]:text-primary active:translate-y-0 active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--el-color-primary-light-5)] disabled:opacity-45 disabled:shadow-none disabled:cursor-not-allowed disabled:translate-y-0';

export const tileIconClass =
  'inline-flex items-center justify-center shrink-0 w-5.5 h-5.5 rounded-md bg-background-subtle text-foreground-secondary transition-[background-color,color] duration-150';

export const tileLabelClass = 'min-w-0 overflow-hidden text-ellipsis whitespace-nowrap';

export const leftRailClass = 'editor-left-rail';

export const panelTabsClass = 'editor-panel-tabs';

export const segmentTabsClass = 'editor-segment-tabs';

/**
 * 二级头部统一 46px；没有全局 border-box，必须带 box-border，Emotion 的 42px 需 `!` 压住。
 */
export const moduleHeaderClass = 'box-border h-[46px]!';

export const editorSurfaceClass = 'editor-surface bg-background text-foreground';

/** 属性面板字段帮助 tooltip：说明含示例结构，需要限宽换行（样式在 element-plus-skin.css） */
export const fieldHelpPopperClass = 'field-help-popper';
