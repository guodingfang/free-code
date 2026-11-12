/** 生成质量看板样式：admin 自家 Tailwind utilities + 语义 token，与数据看板同一套层级语言。 */

/** 内容列：`.page-content` 是 flex 列但没有 gap，行间距只能由这一层给出 */
export const contentClass = 'flex flex-col gap-4';

export const heroClass =
  'shrink-0 rounded-xl border border-border-light bg-background-white bg-linear-to-r from-primary/5 via-background-white to-background-white px-6 py-5';
export const heroContentClass = 'flex flex-wrap items-center justify-between gap-4';
export const heroMainClass = 'flex min-w-0 items-center gap-3.5';
export const heroIconClass =
  'flex size-11 shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-primary/20 to-primary/5 text-primary ring-1 ring-primary/15';
export const heroTitleRowClass = 'flex flex-wrap items-center gap-2';
export const heroTitleClass = 'text-[20px] font-semibold leading-7 tracking-tight text-foreground-emphasis';
export const heroMetaClass =
  'inline-flex items-center gap-1 rounded-full border border-border-light bg-background-white/80 px-2 py-0.5 text-[11px] leading-4 text-foreground-secondary';
export const heroDescClass = 'mt-1 text-xs leading-4.5 text-foreground-secondary';
export const heroActionsClass = 'flex shrink-0 flex-wrap items-center gap-2';
export const refreshButtonClass =
  'flex shrink-0 cursor-pointer items-center gap-1 rounded-base border border-border-light bg-background-white px-2.5 py-1.5 text-xs text-foreground-secondary transition-colors hover:border-primary/30 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary disabled:cursor-default disabled:opacity-60';

/** 指标卡：四列，窄屏折成两列 */
export const statGridClass = 'grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4';
export const statCardClass =
  'flex min-w-0 flex-col rounded-xl border border-border-light bg-background-white px-5 py-4';
export const statTopClass = 'flex items-center gap-2.5';
export const statChipClass = 'flex size-8 shrink-0 items-center justify-center rounded-lg';
export const statLabelClass = 'truncate text-xs text-foreground-secondary';
export const statValueRowClass = 'mt-3 flex items-baseline gap-1';
export const statValueClass = 'text-[28px] font-semibold leading-none tabular-nums text-foreground-emphasis';
export const statUnitClass = 'text-xs text-foreground-secondary';
export const statHintClass = 'mt-2 flex min-h-4 items-center gap-1 text-[11px] leading-4 text-foreground-secondary';

/** 面板卡：标题 / 描述 / 右上动作 / 内容 */
export const panelCardClass = 'flex min-w-0 flex-col rounded-xl border border-border-light bg-background-white p-5';
export const panelCardGrowClass = 'min-h-0 flex-1';
export const panelHeaderClass = 'flex shrink-0 items-start justify-between gap-3 border-b border-border-light pb-3';
export const panelHeaderMainClass = 'flex min-w-0 items-center gap-2.5';
export const panelIconClass =
  'flex size-8 shrink-0 items-center justify-center rounded-lg bg-linear-to-br from-primary/15 to-primary/5 text-primary ring-1 ring-primary/10';
export const panelTitleClass = 'text-[14px] font-semibold leading-5 tracking-tight text-foreground-emphasis';
export const panelDescClass = 'mt-0.5 text-[11.5px] leading-4 text-foreground-secondary';
export const panelBodyClass = 'mt-3.5 min-h-0 flex-1';

/** 趋势图底部的三项摘要 */
export const summaryRowClass = 'mt-3 grid grid-cols-3 gap-3 border-t border-border-light pt-3';
export const summaryCellClass = 'flex flex-col gap-1';
export const summaryLabelClass = 'text-[11px] leading-4 text-foreground-secondary';
export const summaryValueClass = 'text-[15px] font-semibold leading-5 tabular-nums text-foreground-emphasis';

/** 空数据盖在图表上的提示层 */
export const chartOverlayClass = 'pointer-events-none absolute inset-0 flex items-center justify-center';

/** 基线概况：门槛结论条 + 事实行 */
export const gateBannerClass = 'flex items-start gap-3 rounded-base border px-3.5 py-3';
export const gateIconClass = 'mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg';
export const gateTitleClass = 'text-[13px] font-semibold leading-5';
export const gateDescClass = 'mt-0.5 text-[11px] leading-4 text-foreground-secondary';
export const factListClass = 'mt-3 flex flex-col divide-y divide-border-light';
export const factRowClass = 'flex items-center justify-between gap-3 py-2 text-[12px] leading-5';
export const factLabelClass = 'shrink-0 text-foreground-secondary';
export const factValueClass = 'min-w-0 truncate text-right font-medium tabular-nums text-foreground-emphasis';
export const factMonoClass = 'min-w-0 truncate text-right font-mono text-[11px] text-foreground-secondary';

/** 用例表格容器：ListTable 要一个确定高度才能内部滚动 */
export const caseTableWrapClass = 'h-[440px] min-h-0';

/** 详情弹框里的变更分组 */
export const changeGroupClass = 'flex flex-col gap-2';
export const changeGroupHeaderClass = 'flex items-center gap-2';
export const changeGroupTitleClass = 'text-[13px] font-semibold text-foreground-emphasis';
export const changeListClass = 'flex flex-col gap-1.5';
export const changeItemClass =
  'flex items-start gap-2 rounded-base border border-border-light bg-background-subtle/40 px-3 py-2';
export const changeKindClass =
  'shrink-0 rounded-base bg-background-subtle px-1.5 py-px font-mono text-[11px] leading-4.5 text-foreground-secondary';
export const changeDetailClass =
  'min-w-0 flex-1 whitespace-pre-wrap wrap-break-word text-[12px] leading-5 text-foreground';
export const emptyGroupClass =
  'rounded-base border border-dashed border-border-light px-3 py-3 text-[12px] text-foreground-secondary';
