export const box = 'p-3 flex flex-col gap-3';
export const label = 'text-[12px] text-foreground-secondary';
export const card = 'border border-border-light rounded-lg p-3 flex flex-col gap-2 bg-background';
export const cardTitle = 'text-[13px] font-semibold text-foreground-emphasis';
export const titleRow = 'flex items-center gap-2 h-8';
export const spacer = 'flex-1';
export const actionRow = 'h-8 flex items-center gap-2 bg-background rounded';
/** 多选模式下的动作行：整行可点，hover 反馈 */
export const checkRow = 'cursor-pointer transition-[background-color] duration-150 hover:bg-background-hover';
export const opRow = 'flex items-center';
/** 动作摘要：单行、超长省略号（flex 弹性收缩由 tooltip 外层承担），不自动换行 */
export const summary = 'text-[12px] overflow-hidden text-ellipsis whitespace-nowrap w-full';
export const emptyHint = 'text-[12px] text-foreground-disabled py-1';
