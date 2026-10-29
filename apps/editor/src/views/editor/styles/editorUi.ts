/**
 * 编辑器界面统一视觉层：只用语义 token，字号 11–13px，圆角 6–8 / 面板 9–12px，
 * 可点元素带 hover / active / focus-visible。
 * 面板内 Element Plus 内部节点覆盖集中在 `style/element-plus-skin.css`，这里只导出类名。
 */

// ==================== 文案 ====================

export const hintTextClass = 'text-[12px] leading-[1.6] text-foreground-secondary';

// ==================== 组件库条目 ====================

/** 组件库方块：图标 + 名称，悬浮轻微上浮 */
export const tileClass =
  'flex items-center gap-1.5 w-full h-8.5 px-2.25 border border-border-light rounded-lg bg-background-white font-[inherit] text-[12px] leading-4 text-foreground text-left cursor-grab overflow-hidden transition-[border-color,background-color,box-shadow,transform] duration-150 hover:border-[color-mix(in_srgb,var(--primary-color)_45%,var(--border-color-light))] hover:bg-background-subtle hover:shadow-token-sm hover:-translate-y-px [&:hover_.el-tile-icon]:bg-[color-mix(in_srgb,var(--primary-color)_12%,transparent)] [&:hover_.el-tile-icon]:text-primary active:translate-y-0 active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--el-color-primary-light-5)] disabled:opacity-45 disabled:shadow-none disabled:cursor-not-allowed disabled:translate-y-0';

/** 条目里的图标胶囊：统一 22px，hover 时跟随主题色 */
export const tileIconClass =
  'inline-flex items-center justify-center shrink-0 w-5.5 h-5.5 rounded-md bg-background-subtle text-foreground-secondary transition-[background-color,color] duration-150';

export const tileLabelClass = 'min-w-0 overflow-hidden text-ellipsis whitespace-nowrap';

// ==================== 左侧图标栏 ====================

export const leftRailClass = 'editor-left-rail';

// ==================== 右侧面板页签 ====================

export const panelTabsClass = 'editor-panel-tabs';

/** 面板内嵌的二级页签（如组件库的基础/组合/业务）：紧凑分段样式 */
export const segmentTabsClass = 'editor-segment-tabs';

/**
 * 左栏各模块的二级头部（工具栏 / 大纲头）：与组件仓库的分段页签头部统一 46px。
 * 编辑器没有全局 `box-sizing: border-box`，必须一起带 `box-border`，
 * 否则 `height` 只作用于内容盒，叠上内边距与下边框后整体变高；
 * Emotion 里写死的 42px 是未分层样式，需要 `!` 才能压住。
 */
export const moduleHeaderClass = 'box-border h-[46px]!';

// ==================== 面板内 Element Plus 口径 ====================

export const editorSurfaceClass = 'editor-surface bg-background text-foreground';

/** 属性面板字段帮助 tooltip：说明含示例结构，需要限宽换行（样式在 element-plus-skin.css） */
export const fieldHelpPopperClass = 'field-help-popper';
