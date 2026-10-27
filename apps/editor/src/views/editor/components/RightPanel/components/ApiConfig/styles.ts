export const stackClass = 'flex flex-col gap-2 px-4 mb-3';

export const statusPillClass =
  'inline-flex items-center gap-1 shrink-0 h-5 px-1.5 rounded-full bg-background-white text-[10.5px] leading-5 whitespace-nowrap';

export const boundNameClass =
  'min-w-0 overflow-hidden text-[12px] font-semibold text-ellipsis whitespace-nowrap text-foreground-emphasis';

export const boundMetaClass =
  'min-w-0 overflow-hidden font-mono text-[10.5px] text-ellipsis whitespace-nowrap text-foreground-disabled';

export const chipBase =
  'inline-flex items-center h-6 px-2 rounded-md border font-mono text-[11px] leading-5 cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--border-color-focus)]';
export const chipIdle =
  'border-border-light bg-background-white text-foreground-secondary hover:border-border-strong hover:text-foreground';
export const chipActive = 'border-primary bg-[color-mix(in_srgb,var(--primary-color)_10%,transparent)] text-primary';

export const ruleRowClass =
  'flex items-center gap-1.5 h-9 pl-1 pr-1.5 rounded-lg border border-border-light bg-background-white transition-colors duration-150 hover:border-border-strong';

export const ruleIndexClass =
  'inline-flex items-center justify-center shrink-0 w-4.5 h-4.5 rounded-full bg-background-subtle font-mono text-[10px] text-foreground-secondary';

export const ruleSummaryClass =
  'flex-1 min-w-0 overflow-hidden text-[12px] text-foreground text-ellipsis whitespace-nowrap';

export const jsonHeaderClass =
  'flex items-center gap-2 w-full h-9 px-2.5 border-0 bg-background-subtle font-[inherit] text-[12px] font-semibold text-foreground cursor-pointer transition-colors duration-150 hover:bg-background-hover focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--border-color-focus)]';
