export const toolbarRootClass =
  'flex items-center justify-between gap-3 shrink-0 h-10 px-2.5 border-b border-border-light bg-background overflow-x-auto [&::-webkit-scrollbar]:hidden';

export const groupClass = 'flex items-center gap-0.5 shrink-0';

export const widthLabelClass = 'shrink-0 pl-1.5 text-[12px] leading-4 text-foreground-secondary';

/** 缩放百分比：点击复位 100%，所以做成按钮而不是纯文本 */
export const zoomValueClass =
  'shrink-0 min-w-12 h-7 px-1.5 border-0 rounded-md bg-transparent font-[inherit] text-[12px] leading-4 tabular-nums text-foreground cursor-pointer transition-colors duration-150 hover:bg-background-hover focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--border-color-focus)]';

/**
 * 画布宽度输入框的 Element Plus 内部节点覆盖，规则在 style/element-plus-skin.css。
 * 外层尺寸与间距用 Tailwind（见使用处），两层不碰同一属性。
 */
export const widthInputClass = 'editor-width-input';

export const historyListClass = 'flex flex-col gap-px max-h-72 overflow-y-auto';

export const historyEmptyClass = 'py-2.5 px-2 text-[12px] leading-4 text-foreground-secondary text-center';

export const historyItemClass =
  'flex items-center gap-2 w-full min-h-7 px-2 py-1 border-none rounded-md bg-transparent font-[inherit] text-[12px] leading-4 text-foreground text-left cursor-pointer transition-colors duration-150 hover:bg-background-hover focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--el-color-primary-light-5)] disabled:bg-transparent disabled:text-foreground-disabled disabled:cursor-default';

export const historyItemActiveClass =
  'bg-[color-mix(in_srgb,var(--primary-color)_12%,transparent)] text-primary font-semibold hover:bg-[color-mix(in_srgb,var(--primary-color)_16%,transparent)]';

export const historyDotClass = 'shrink-0 w-1.5 h-1.5 rounded-full bg-border-strong';

export const historyDotActiveClass = 'bg-primary';

export const historyLabelClass = 'flex-1 min-w-0 overflow-hidden text-ellipsis whitespace-nowrap';

export const historyCurrentClass = 'shrink-0 text-[11px] text-primary';
