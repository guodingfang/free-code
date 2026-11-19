/**
 * 详情页共用布局；Card 的未分层 Emotion surface 在这里用 `!` 统一覆盖。
 */
export const surfaceCardClass = 'rounded-lg! border-border-light! bg-background-white!';

/** 左导航 + 右面板 */
export const layoutClass = 'flex min-h-0 flex-1 gap-3';

export const sectionNavClass = 'flex flex-col gap-0.5';

export const sectionNavItemClass =
  'flex h-9.5! w-full cursor-pointer items-center justify-start! gap-2.5 rounded-base! border-0! px-2.5! text-left! text-[13px]! transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary';
/** Button 渲染导航项时插槽被包一层 span，布局要透传到这层 */
export const sectionNavButtonContentClass = '[&>span]:flex [&>span]:w-full [&>span]:items-center [&>span]:gap-2.5';
export const sectionNavItemIdleClass =
  'bg-transparent! font-normal! text-foreground! hover:bg-background-hover! hover:text-foreground-emphasis!';
export const sectionNavItemActiveClass = 'bg-primary/15! font-semibold! text-primary! hover:text-primary!';

/** Element Plus 图标组件只输出 <svg>，尺寸直接作用在子 svg 上 */
export const sectionNavIconClass = 'flex text-base [&_svg]:size-4';

export const sectionNavCountClass =
  'ml-auto h-4.5 min-w-5 rounded-full px-1.5 text-center text-[11px] font-medium leading-4.5 tabular-nums';
export const sectionNavCountIdleClass = 'bg-background-emphasis text-foreground-secondary';
export const sectionNavCountActiveClass = 'bg-primary/15 text-primary';

/** Card 的 card-content 是块级容器，这一层负责把「标题 / 内容 / 页脚」撑成三段式 */
export const panelClass = 'flex h-full min-h-0 flex-col';

/** 详情页信息头：返回、图标、标题与元信息 */
export const detailHeaderClass = 'flex min-w-0 items-center gap-4';

/** 返回按钮：覆盖 ElButton.is-text 的默认高度 / 内边距 / 文字色（EP 样式未分层，需 `!`） */
export const detailBackButtonClass =
  'h-8! px-2.5! text-foreground-secondary! hover:bg-background-hover! hover:text-foreground-emphasis!';

export const detailIconClass =
  'flex size-12 shrink-0 items-center justify-center rounded-lg border border-primary/30 bg-linear-to-br from-primary/25 to-primary/10 text-[22px] font-semibold text-primary';

export const detailMetaClass = 'flex flex-wrap items-center gap-3.5 text-xs text-foreground-secondary';

export const codeChipClass =
  'rounded-base border border-border-light bg-background-subtle px-2 py-px font-mono text-xs leading-4.5 text-foreground-secondary';

export const sectionHeaderClass =
  'flex shrink-0 items-center justify-between gap-4 border-b border-border-light px-6 py-3.5';

export const sectionTitleClass = 'text-[15px] font-semibold leading-5.5 text-foreground-emphasis';

export const sectionDescClass = 'mt-0.5 text-xs leading-4.5 text-foreground-secondary';

export const footerClass = 'flex shrink-0 justify-end gap-2.5 border-t border-border-light px-6 py-3';

export const formBodyClass = 'min-h-0 flex-1 overflow-auto px-6 py-5';

/** 基本信息两列栅格：短字段并排，长文本用 col-span-full 跨两列 */
export const formGridClass = 'grid max-w-190 grid-cols-2 gap-x-5';

export const tableBodyClass = 'flex min-h-0 flex-1 flex-col px-6 pt-4 pb-5';

export const tableWrapClass = 'min-h-0 flex-1';

/** 空数据直接铺一个居中的空状态，比「200px 表格 + 页脚提示」更完整 */
export const emptyStateClass = 'flex min-h-0 flex-1 items-center justify-center';

/** 详情信息栅格：标签 + 值同一行，值与值在列内左对齐成一条线 */
export const detailInfoGridClass = 'grid grid-cols-1 gap-x-8 gap-y-2.5 sm:grid-cols-2 lg:grid-cols-3';
export const detailInfoItemClass = 'flex min-w-0 items-baseline gap-2';
export const detailInfoLabelClass = 'w-20 shrink-0 text-[12px] leading-5 text-foreground-secondary';
export const detailInfoValueClass = 'min-w-0 flex-1 truncate text-[13px] leading-5 text-foreground-emphasis';

/** 详情统计块：概览页顶部的四个数字 */
export const detailStatGridClass = 'grid grid-cols-2 gap-2.5 md:grid-cols-4';
export const detailStatClass = 'flex flex-col gap-0.5 rounded-base bg-background-subtle/60 px-3.5 py-3';
export const detailStatLabelClass = 'text-[11px] leading-4 text-foreground-secondary';
export const detailStatValueClass =
  'truncate text-[15px] font-semibold leading-5 tabular-nums text-foreground-emphasis';

/** 长 ID / 哈希：与复制按钮同排时保持省略号，不把栅格撑破 */
export const detailMonoValueClass = 'min-w-0 truncate font-mono text-[11px] leading-4 text-foreground-secondary';

/** 详情里的复制按钮：图标按钮比一行「复制」文字更省空间（EP 样式未分层，尺寸/颜色需 `!`） */
export const copyIconButtonClass =
  'inline-flex size-6! shrink-0 cursor-pointer items-center justify-center rounded-base! border-0! bg-transparent! p-0! text-foreground-secondary! transition-colors hover:bg-primary/12! hover:text-primary!';

/**
 * 分页条：粘在滚动区底部。
 * 详情面板的滚动容器是父级（`px-6 py-5`），把分页放在列表末尾时，一页 10 条长文本
 * 要滚到底才看得见翻页，用户会以为「只能加载 10 条」。
 */
/**
 * 分页条：面板自己滚（`tableBody` 布局）时作为固定页脚，始终可见。
 * 不能用 `position: sticky` —— 长列表里它初始就在视口下方，用户要先滚到底才看得到，
 * 正是「以为只能加载 10 条」的来源。
 */
export const pagerBarClass =
  'shrink-0 flex flex-wrap items-center justify-end gap-2 border-t border-border-light px-1 pt-2.5';

/** 面板内滚动区：撑满剩余高度，只有它滚，页脚不动 */
export const panelScrollClass = 'min-h-0 flex-1 overflow-auto';
