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

/**
 * 页头：一块带主色渐变的面板，而不是裸露的标题。
 * 渐变与列表页头完全同一套（from-primary/5 → 表面色，从左到右），不再叠柔光——
 * 叠一层会让看板头明显比其他页深。
 */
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
/** 页头主操作（新建页面）：实心主色，比右侧的「刷新」高一级 */
export const primaryButtonClass =
  'flex shrink-0 cursor-pointer items-center gap-1 rounded-base bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary';

/** 面板卡：看板里每块内容共用一个壳（标题 / 描述 / 右上角动作 / 内容） */
export const panelCardClass = 'flex min-w-0 flex-col rounded-xl border border-border-light bg-background-white p-5';
/** 头部与内容之间用一条细线分区，标题区不再浮在卡片上 */
export const panelHeaderClass = 'flex shrink-0 items-start justify-between gap-3 border-b border-border-light pb-3';
export const panelHeaderMainClass = 'flex min-w-0 items-center gap-2.5';
export const panelIconClass =
  'flex size-8 shrink-0 items-center justify-center rounded-lg bg-linear-to-br from-primary/15 to-primary/5 text-primary ring-1 ring-primary/10';
export const panelTitleClass = 'text-[14px] font-semibold leading-5 tracking-tight text-foreground-emphasis';
export const panelDescClass = 'mt-0.5 text-[11.5px] leading-4 text-foreground-secondary';
export const panelBodyClass = 'mt-3.5 min-h-0 flex-1';

/** 「查看全部」：文字 + 箭头，比按钮轻，和 editor 的次级动作用同一套观感 */
export const panelActionClass =
  'flex shrink-0 cursor-pointer items-center gap-0.5 rounded-sm border-0 bg-transparent px-1 py-0.5 text-xs text-foreground-secondary transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary';

/** 指标卡 */
export const statCardClass =
  'flex min-w-0 flex-col rounded-xl border border-border-light bg-background-white px-5 py-3.5';
/** 有跳转目标的卡片：轻微抬升 + 主色描边，提示「这里可以点」 */
export const statCardInteractiveClass =
  'group cursor-pointer text-left transition-[border-color,box-shadow,transform] duration-150 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-[0_10px_24px_-18px_rgb(0_0_0_/_0.45)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';
export const statChipClass = 'flex size-8 shrink-0 items-center justify-center rounded-lg text-base';
export const statChipMotionClass = 'transition-transform duration-150 group-hover:scale-105';
export const statGoClass =
  'ml-auto flex size-5 shrink-0 items-center justify-center rounded-full text-foreground-secondary opacity-0 transition-opacity duration-150 group-hover:opacity-100';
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

/**
 * 页面状态分布：中间一个环形图（圆心是页面总数），下方三行图例。
 * 环形图比一条比例条占地方，正好把面板撑满；每段之间留一点缝，悬停图例时其余段淡出。
 */
export const statusDonutWrapClass = 'relative size-32 shrink-0';
export const statusDonutSvgClass = 'size-full -rotate-90';
export const statusDonutSegmentClass = 'transition-opacity duration-200';
export const statusDonutCenterClass = 'pointer-events-none absolute inset-0 flex flex-col items-center justify-center';
export const statusDonutTotalClass = 'text-[22px] font-semibold leading-7 tabular-nums text-foreground-emphasis';
export const statusDonutLabelClass = 'text-[11px] leading-4 text-foreground-secondary';
export const statusLegendClass = 'mt-4 flex w-full flex-col gap-0.5';
export const statusRowClass =
  'flex items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-background-hover';
export const statusRowMutedClass = 'opacity-55';
export const statusDotClass = 'size-2 shrink-0 rounded-full';
export const statusLabelClass = 'min-w-0 flex-1 truncate text-[13px] text-foreground';
export const statusCountClass = 'shrink-0 text-[13px] font-semibold tabular-nums text-foreground-emphasis';
export const statusPercentClass = 'w-10 shrink-0 text-right text-[11px] tabular-nums text-foreground-secondary';

/** 操作动态的行首头像：取操作人首字，替掉一整列纯文本 */
export const listAvatarClass =
  'flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-semibold uppercase text-primary';

/**
 * 组件资产 / 知识库面板：顶部是分类摘要，下方是最近维护的条目。
 * 与页面状态分布共用「数字 → 比例条 → 明细」的阅读顺序，但排得更紧凑，避免看板继续变长。
 */
export const panelStackClass = 'flex flex-col gap-4';
export const assetTotalClass = 'flex items-baseline gap-1.5';
export const assetTotalValueClass = 'text-[28px] font-semibold leading-8 tabular-nums text-foreground-emphasis';
export const assetTotalLabelClass = 'text-xs text-foreground-secondary';
export const categoryBarClass = 'mt-2 flex h-1.5 overflow-hidden rounded-full bg-background-active';
export const categoryBarSegmentClass = 'h-full';
export const miniStatGridClass = 'grid grid-cols-3 gap-2';
export const miniStatClass =
  'flex min-w-0 flex-col rounded-lg border border-border-light bg-background-subtle px-2.5 py-2 text-left';
export const miniStatInteractiveClass =
  'cursor-pointer transition-colors hover:border-primary/30 hover:bg-background-hover focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary';
export const miniStatLabelClass =
  'flex min-w-0 items-center gap-1.5 truncate text-[11px] leading-4 text-foreground-secondary';
export const miniStatDotClass = 'size-1.5 shrink-0 rounded-full';
export const miniStatValueRowClass = 'mt-0.5 flex items-baseline gap-1';
export const miniStatValueClass = 'text-[18px] font-semibold leading-6 tabular-nums text-foreground-emphasis';
export const miniStatUnitClass = 'text-[11px] leading-4 text-foreground-secondary';
export const miniStatPercentClass = 'ml-auto text-[11px] leading-4 tabular-nums text-foreground-secondary';
export const listSectionClass = 'flex flex-col gap-1.5';
export const listSectionTitleClass = 'text-[11px] font-medium leading-4 text-foreground-secondary';
export const listIconClass =
  'flex size-6 shrink-0 items-center justify-center rounded-base bg-background-subtle text-foreground-secondary';
