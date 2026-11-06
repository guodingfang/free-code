/** 列表页通用样式：页面头、列表面板、工具条、行内单元格与统计胶囊 */

export const mutedClass = 'text-[12px] text-foreground-secondary';

/** 表格双行单元格：主信息在上、标识或补充信息在下，避免为两个字段各占一列 */
export const cellPrimaryClass = 'block max-w-full truncate text-[13px] font-medium leading-5 text-foreground-emphasis';
export const cellSecondaryClass =
  'mt-0.5 block max-w-full truncate font-mono text-[11px] leading-4 text-foreground-secondary';
export const cellClampClass =
  'line-clamp-2 whitespace-normal wrap-break-word text-[12px] leading-[18px] text-foreground';
export const cellNumberClass = 'text-[13px] font-semibold tabular-nums text-foreground-emphasis';
export const cellNumberUnitClass = 'ml-1 text-[11px] font-normal text-foreground-secondary';
export const cellActionClass = 'inline-flex items-center gap-3';

/** 多值标签组（模块归属、角色、维度）：换行不断列，间距由 gap 统一 */
export const tagListClass = 'flex flex-wrap items-center gap-1';

/** 列表头部统计胶囊 */
export const countChipClass =
  'inline-flex items-center gap-1 rounded-full border border-border-light bg-background-white px-2.5 py-1 text-[11px] leading-4 text-foreground-secondary';
export const countChipValueClass = 'font-semibold tabular-nums text-foreground-emphasis';

/** 列表页头：与工具条 / 表格同卡，顶部一条浅色带承担标题、统计与主操作 */
export const listPanelHeaderClass =
  'flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border-light bg-linear-to-r from-primary/5 via-background-white to-background-white px-5 py-3.5';
export const listHeaderMainClass = 'flex min-w-0 items-center gap-3';
export const listHeaderIconClass =
  'flex size-10 shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-primary/20 to-primary/5 text-primary ring-1 ring-primary/15';
export const listTitleClass = 'text-[17px] font-semibold leading-6 tracking-tight text-foreground-emphasis';
export const listDescClass = 'mt-1 text-xs leading-4.5 text-foreground-secondary';
export const listHeaderActionsClass = 'flex shrink-0 flex-wrap items-center gap-2';

/** 列表面板：页头 / 工具条 / 表格 / 分页共用一张卡，表格贴边，分隔线交给 border */
export const listPanelClass =
  'flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-border-light bg-background-white shadow-[0_1px_2px_0_rgb(0_0_0_/_0.03)]';
export const listToolbarClass = 'flex shrink-0 flex-wrap items-center gap-2.5 px-5 py-3';
export const listFooterClass = 'flex w-full items-center justify-end border-t border-border-light px-5 pt-3 pb-1';

/** 行首图标块：让一列文本在长列表里有可扫读的锚点 */
export const rowIconClass =
  'flex size-7 shrink-0 items-center justify-center rounded-base bg-background-subtle text-foreground-secondary';
export const rowMainClass = 'flex min-w-0 items-center gap-2.5';

/** 日期 / 时间两行：比一整串「2026-11-04 16:08:35」更容易扫读 */
export const cellDateClass = 'block text-[12px] leading-4 tabular-nums text-foreground';
export const cellTimeClass = 'block text-[11px] leading-4 tabular-nums text-foreground-secondary';

/** 版本号胶囊：不带边框，靠底色 + 等宽字和分组 / 时间这类弱信息拉开层级 */
export const versionChipClass =
  'rounded-base bg-background-subtle px-1.5 py-px font-mono text-[11px] font-medium leading-4 text-foreground-emphasis';

/** 置信度小刻度条：给 0–1 的置信度一个可比较的长度，而不是只读两位小数 */
export const meterRowClass = 'flex items-center gap-1.5';
export const meterTrackClass = 'h-1 w-9 shrink-0 overflow-hidden rounded-full bg-background-active';
export const meterFillClass = 'block h-full rounded-full';
export const meterValueClass = 'text-[11px] leading-4 tabular-nums text-foreground-secondary';
