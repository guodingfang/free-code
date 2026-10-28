/**
 * 数据看板的样式常量。
 *
 * 全部是 admin 自家的 Tailwind utilities（入口 `style/tailwind.css`），
 * 颜色只引语义 token：卡片 = 表面色 + 细边框，层级靠底色差表达，不加投影。
 *
 * 节奏比编辑器的工作台更松：看板是「总览」，一眼扫完比塞得满更重要 ——
 * 行间距 16px、卡片内边距 20px，指标数字是整页最大的字号。
 */

/** 内容列：`.page-content` 是 flex 列但没有 gap，行与行的间距只能由这一层给出 */
export const contentClass = 'flex flex-col gap-4';

/** 页头 */
export const pageHeaderClass = 'flex shrink-0 items-end justify-between gap-4';
export const pageTitleClass = 'text-xl font-semibold leading-7 text-foreground-emphasis';
export const pageDescClass = 'mt-1 text-xs leading-4.5 text-foreground-secondary';
export const refreshButtonClass =
  'flex shrink-0 cursor-pointer items-center gap-1 rounded-base border border-border-light bg-background-white px-2.5 py-1.5 text-xs text-foreground-secondary transition-colors hover:border-primary/30 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary disabled:cursor-default disabled:opacity-60';

/** 面板卡：看板里每块内容共用一个壳（标题 / 描述 / 右上角动作 / 内容） */
export const panelCardClass = 'flex min-w-0 flex-col rounded-lg border border-border-light bg-background-white p-5';
export const panelHeaderClass = 'flex shrink-0 items-start justify-between gap-3';
export const panelTitleClass = 'text-sm font-semibold leading-5.5 text-foreground-emphasis';
export const panelDescClass = 'mt-0.5 text-xs leading-4.5 text-foreground-secondary';
export const panelBodyClass = 'mt-4 min-h-0 flex-1';

/** 「查看全部」：文字 + 箭头，比按钮轻，和 editor 的次级动作用同一套观感 */
export const panelActionClass =
  'flex shrink-0 cursor-pointer items-center gap-0.5 rounded-sm border-0 bg-transparent px-1 py-0.5 text-xs text-foreground-secondary transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary';

/** 指标卡 */
export const statCardClass =
  'flex min-w-0 flex-col rounded-lg border border-border-light bg-background-white px-5 py-3.5';
export const statChipClass = 'flex size-8 shrink-0 items-center justify-center rounded-lg text-base';
export const statLabelClass = 'truncate text-xs text-foreground-secondary';
export const statValueClass = 'mt-2.5 text-[28px] font-semibold leading-none tabular-nums text-foreground-emphasis';
/**
 * 副标题位：没有辅助数据时也保留 16px 高度，六张卡的数字基线才对得齐。
 * 这里**不带**文字色 —— 环比那一条要换成 success / danger，
 * 而同一层里的两个 color utility 胜负由 Tailwind 生成顺序决定，不能靠拼接先后。
 */
export const statHintClass = 'mt-1.5 flex min-h-4 items-center gap-1 text-[11px] leading-4';
export const statHintMutedClass = 'text-foreground-secondary';

/** 区间切换（分段控件）：与模块详情的环境切换同一套 */
export const rangeSwitchClass =
  'inline-flex shrink-0 gap-0.5 rounded-lg border border-border-light bg-background-subtle p-0.75';
export const rangeItemClass =
  'cursor-pointer rounded-base border-0 px-2.5 py-1 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary';
export const rangeItemIdleClass = 'bg-transparent text-foreground hover:text-foreground-emphasis';
export const rangeItemActiveClass = 'bg-primary/15 font-semibold text-primary';

/** 趋势图底部的三项摘要 */
export const summaryRowClass = 'mt-3 grid grid-cols-3 gap-3 border-t border-border-light pt-3';
export const summaryCellClass = 'flex flex-col gap-1';
export const summaryLabelClass = 'text-[11px] leading-4 text-foreground-secondary';
export const summaryValueClass = 'text-[15px] font-semibold leading-5 tabular-nums text-foreground-emphasis';

/**
 * 列表（最近更新的页面 / 操作动态）。
 * 行本身往左右各探出 8px（`-mx-2`），悬停底色就能贴到卡片内边距边缘，
 * 视觉上是一整条可点的行，而不是浮在中间的胶囊。
 */
export const listClass = '-mx-2 flex flex-col';
export const listRowClass =
  'flex items-center gap-3 rounded-base px-2 py-2 transition-colors hover:bg-background-hover';
export const listTitleClass = 'min-w-0 flex-1 truncate text-[13px] text-foreground-emphasis';
export const listMetaClass = 'shrink-0 text-xs text-foreground-secondary';
export const listTimeClass = 'shrink-0 text-right text-xs tabular-nums text-foreground-secondary';
/** 行尾快捷动作：常驻但压低，悬停/聚焦时才用主色 */
export const rowActionClass =
  'flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-base border-0 bg-transparent text-foreground-secondary transition-colors hover:bg-primary/12 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary';

/** 空数据盖在图表上的提示层 */
export const chartOverlayClass = 'pointer-events-none absolute inset-0 flex items-center justify-center';

/** 面板内容在卡片里纵向居中：面板高度由同一行的兄弟卡片决定，内容少时不要顶在上沿 */
export const panelCenterClass = 'flex h-full flex-col justify-center';

/** 页面状态分布：每一态一行「名称 + 数量 + 占比 + 进度条」 */
export const statusLegendClass = 'flex flex-col gap-4';
export const statusRowClass = 'flex flex-col gap-1.5';
export const statusRowHeadClass = 'flex items-center gap-2 text-xs';
export const statusTrackClass = 'h-1.5 w-full overflow-hidden rounded-full bg-background-active';
export const statusFillClass = 'h-full rounded-full transition-[width] duration-300';
export const statusTotalRowClass = 'mt-5 flex items-center justify-between border-t border-border-light pt-3.5';
export const statusTotalLabelClass = 'text-xs text-foreground-secondary';
export const statusTotalValueClass = 'text-[13px] font-semibold tabular-nums text-foreground-emphasis';
