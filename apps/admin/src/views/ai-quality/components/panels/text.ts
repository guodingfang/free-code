/**
 * 质量页各面板共用的文字/条形样式串。
 *
 * 抽成常量而不是散落各处：同一份 12px 主/次文字规格出现在 5 个面板里，
 * 改口径时只改这里，避免改一处漏一处。
 */
export const rowClass = 'flex items-center gap-2 py-1';
export const labelClass = 'min-w-0 flex-1 truncate text-[12px] leading-4 text-foreground-secondary';
export const valueClass = 'shrink-0 text-[12px] font-medium tabular-nums text-foreground-emphasis';
export const tinyClass = 'text-[11px] leading-4 text-foreground-disabled';
export const barTrackClass = 'h-1.5 w-full overflow-hidden rounded-full bg-background-active';
export const barFillClass = 'block h-full rounded-full';
