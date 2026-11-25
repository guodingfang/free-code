/** 任务中心：统计卡 + 列表，沿用 admin 列表页的 Tailwind utilities 与语义 token */

export const statGridClass = 'mb-2.5 grid shrink-0 grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-7';

/** 选中态写成 data 变体：同一元素上 border / bg 各只有一处声明，胜负不依赖 Tailwind 生成顺序 */
export const statCardClass =
  'flex min-w-0 cursor-pointer items-center gap-3 rounded-xl border border-border-light bg-background-white px-4 py-3 text-left transition-colors hover:border-primary/30 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary data-[active=true]:border-primary/50 data-[active=true]:bg-primary/5';

/** 告警卡不是筛选按钮：不能复用 statCardClass 的 cursor / hover，否则靠 utilities 生成顺序分胜负 */
export const statStaticCardClass =
  'flex min-w-0 items-center gap-3 rounded-xl border border-border-light bg-background-white px-4 py-3';

export const statChipClass = 'flex size-9 shrink-0 items-center justify-center rounded-lg';

export const statBodyClass = 'flex min-w-0 flex-col gap-0.5';

export const statLabelClass = 'truncate text-[11.5px] leading-4 text-foreground-secondary';

export const statValueClass = 'text-[22px] font-semibold leading-6 tabular-nums text-foreground-emphasis';

/** 告警卡的数值颜色由阈值决定，基类不能带 text-foreground-emphasis（同属性 utilities 胜负不可控） */
export const statAlertValueClass = 'text-[18px] font-semibold leading-6 tabular-nums';

export const pollingChipClass =
  'inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary/5 px-2 py-0.5 text-[11px] leading-4 text-primary';

export const progressRowClass = 'flex items-center gap-2';

export const progressTrackClass = 'h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-background-active';

export const progressFillClass = 'block h-full rounded-full transition-[width] duration-300';

export const progressValueClass =
  'w-10 shrink-0 text-right text-[11px] leading-4 tabular-nums text-foreground-secondary';

export const monoCellClass = 'block max-w-full truncate font-mono text-[12px] leading-4 text-foreground';
