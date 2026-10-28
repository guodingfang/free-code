import { cn } from '@/utils/cn';

/**
 * 左右布局：左侧纵向导航 + 右侧内容面板，外层收进一张带细边框的卡片。
 * 与 admin 新建样式集弹框的 TokenEditor 同一套结构：
 * 导航栏是次级面（bg-background-subtle）+ 右侧分隔线，内容区留白独立滚动，
 * 让「左导航 / 右内容」靠底色差与 1px 分隔线一眼分开，而不是浮在同一个白面上。
 *
 * 高度链条：Dialog 固定高度 → 正文 contentClass（flex 列）→ 这张卡片吃满剩余高度。
 * 左导航只在自己的栏位里滚（导航项少时不动），右侧面板独立竖向滚动 —— 两者互不影响，
 * 也不会把整张卡片滚出弹窗（Dialog 用 scrollable={false}，正文不再套外层滚动区）。
 */
export const layoutClass = 'flex flex-1 basis-0 min-h-0 overflow-hidden rounded-lg border border-border-light';

export const navClass = 'w-[184px] shrink-0 border-r border-border-light bg-background-subtle';

export const navInnerClass = 'p-1.5';

export const navItemClass =
  'mb-0.5 flex w-full cursor-pointer items-center gap-2 rounded-base border-0 bg-transparent px-2 py-[7px] text-left text-[13px] text-foreground-secondary transition-colors duration-150 hover:bg-background-hover hover:text-foreground-emphasis [&_.nav-icon]:flex [&_.nav-icon]:text-[15px] [&_.nav-icon_svg]:size-[15px]';

// 选中态挂在 data-active 变体上：属性选择器权重高于基础 hover，避免同一层 utility 互相覆盖
export const navItemActiveClass =
  'data-[active=true]:bg-primary/[0.12] data-[active=true]:font-medium data-[active=true]:text-primary data-[active=true]:hover:bg-primary/[0.12] data-[active=true]:hover:text-primary';

export const navCountClass = 'ml-auto text-[11px] tabular-nums';
export const navSuffixClass = 'ml-auto text-[11px] font-normal text-primary';

export const panelClass = 'flex-1 basis-0 min-w-0 min-h-0 flex flex-col';

export const panelHeadClass =
  'flex items-start justify-between shrink-0 gap-4 px-4 pt-3.5 pb-3 border-b border-border-light';
export const panelTitleClass = 'text-[15px] font-semibold leading-[22px] text-[var(--el-text-color-primary)]';
export const panelDescClass = 'mt-0.5 text-[12px] leading-[18px] text-[var(--el-text-color-secondary)]';
export const panelExtraClass = 'shrink-0 flex items-center gap-2';
/** 右侧内容滚动区：用 ElScrollbar（与 admin 弹框同一套细滚动条），不再用原生 overflow */
export const panelScrollClass = 'flex-1 basis-0 min-h-0 [&_.el-scrollbar__bar.is-horizontal]:h-1.5!';
export const panelBodyClass = 'px-4 pt-3.5 pb-4';
export const panelFormClass =
  '[&_.el-form-item]:mb-3.5! [&_.el-form-item__label]:text-[13px]! [&_.el-form-item__label]:text-[var(--el-text-color-regular)]!';

export const idChipClass =
  "font-['JetBrains_Mono',Consolas,Menlo,monospace] text-[11px] leading-[18px] px-1.5 rounded text-[var(--el-text-color-secondary)] bg-[var(--el-bg-color)] border border-[var(--el-border-color-lighter)] whitespace-nowrap";

export const interceptorPanelClass = 'flex flex-col gap-3';

/** 入参 Tab 的「请求参数 / 静态参数」区块 */
export const argsBlockClass = 'mt-4.5 pt-3 border-t border-[var(--el-border-color-lighter)]';
export const argsTitleClass = 'text-[13px] font-semibold text-[var(--el-text-color-primary)]';
export const panelHintClass = 'mt-1 mb-2 text-[12px] leading-[18px] text-[var(--el-text-color-secondary)]';

export const previewCardClass = 'border border-[var(--el-border-color-lighter)] rounded-lg overflow-hidden';
export const previewHeadClass =
  'flex items-center gap-2 min-h-9 px-3 cursor-pointer select-none bg-[var(--el-fill-color-lighter)] hover:bg-[var(--el-fill-color-light)]';
export const previewTitleClass = 'text-[13px] font-semibold text-[var(--el-text-color-primary)]';
export const previewHintClass = 'text-[12px] text-[var(--el-text-color-secondary)]';
export const previewToggleClass =
  'ml-auto inline-flex items-center gap-0.5 text-[12px] text-[var(--el-text-color-secondary)]';
export const chevronClass = (open: boolean) =>
  cn('transition-transform duration-200', open ? 'rotate-180' : 'rotate-0');
export const previewBodyClass = 'px-3 pt-2.5 pb-3';

export const readonlyBadgeClass =
  'text-[12px] leading-[18px] rounded-[3px] px-1.5 text-[var(--el-color-warning)] bg-[rgba(230,162,60,0.14)]';

/** Mock 数据分区：开关卡片 + 工具条 + 内联错误 */
export const mockSwitchCardClass =
  'flex items-start justify-between gap-4 rounded-lg border border-[var(--el-border-color-lighter)] bg-[var(--el-fill-color-lighter)] px-3 py-2.5';
export const mockSwitchTextClass = 'min-w-0 flex-1';
export const mockSwitchTitleClass =
  'flex items-center gap-2 text-[13px] font-semibold text-[var(--el-text-color-primary)]';
export const mockStatusOnClass = 'text-[11px] leading-4 rounded-full px-1.5 font-normal text-primary bg-primary/10';
export const mockStatusOffClass =
  'text-[11px] leading-4 rounded-full px-1.5 font-normal text-[var(--el-text-color-secondary)] bg-[var(--el-fill-color)]';
export const mockToolbarClass = 'mt-4 mb-2 flex items-center justify-between gap-3';
export const mockToolbarTitleClass = 'text-[13px] font-semibold text-[var(--el-text-color-primary)]';
export const mockToolbarActionsClass = 'flex items-center gap-2';
export const mockErrorClass =
  'mt-2 whitespace-pre-wrap rounded border border-danger/35 bg-danger/[0.08] px-2 py-1.5 text-[12px] leading-[18px] text-danger';
/** 入参分区的提示：开启 Mock 后真实请求不会发出 */
export const mockNoticeClass =
  'mb-3 rounded-lg border border-primary/25 bg-primary/[0.06] px-2.5 py-2 text-[12px] leading-[18px] text-[var(--el-text-color-secondary)]';

export const footerClass = 'flex items-center justify-between gap-3';
export const footerMetaClass = 'flex items-center gap-2 min-w-0 text-[12px] text-[var(--el-text-color-secondary)]';
export const footerActionsClass = 'flex items-center gap-2 shrink-0';
