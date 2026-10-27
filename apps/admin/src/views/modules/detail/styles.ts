/**
 * Card 自带未分层 Emotion 的 surface（背景 / 边框 / 10px 圆角），
 * 统一在这里用 `!` 覆盖，避免每个调用点重复解释。
 */
export const surfaceCardClass = 'rounded-lg! border-border-light! bg-background-white!';

/** 模块信息头：返回、图标、标题、编码与元信息 */
export const moduleHeaderClass = 'flex min-w-0 items-center gap-4';

/** 返回按钮：覆盖 ElButton.is-text 的默认高度 / 内边距 / 文字色（EP 样式未分层，需 `!`） */
export const moduleBackButtonClass =
  'h-8! px-2.5! text-foreground-secondary! hover:bg-background-hover! hover:text-foreground-emphasis!';

export const moduleIconClass =
  'flex size-12 shrink-0 items-center justify-center rounded-lg border border-primary/30 bg-linear-to-br from-primary/25 to-primary/10 text-[22px] font-semibold text-primary';

export const moduleMetaClass = 'flex flex-wrap items-center gap-3.5 text-xs text-foreground-secondary';

export const codeChipClass =
  'rounded-base border border-border-light bg-background-subtle px-2 py-px font-mono text-xs leading-4.5 text-foreground-secondary';

/** 左导航 + 右面板 */
export const layoutClass = 'flex min-h-0 flex-1 gap-3';

export const sectionNavClass = 'flex flex-col gap-0.5';

export const sectionNavItemClass =
  'flex h-9.5 w-full cursor-pointer items-center gap-2.5 rounded-base border-0 px-2.5 text-left text-[13px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary';
export const sectionNavItemIdleClass =
  'bg-transparent text-foreground hover:bg-background-hover hover:text-foreground-emphasis';
export const sectionNavItemActiveClass = 'bg-primary/15 font-semibold text-primary';

/** Element Plus 图标组件只输出 <svg>，尺寸直接作用在子 svg 上 */
export const sectionNavIconClass = 'flex text-base [&_svg]:size-4';

export const sectionNavCountClass =
  'ml-auto h-4.5 min-w-5 rounded-full px-1.5 text-center text-[11px] font-medium leading-4.5 tabular-nums';
export const sectionNavCountIdleClass = 'bg-background-emphasis text-foreground-secondary';
export const sectionNavCountActiveClass = 'bg-primary/15 text-primary';

/** Card 的 card-content 是块级容器，这一层负责把「标题 / 内容 / 页脚」撑成三段式 */
export const panelClass = 'flex h-full min-h-0 flex-col';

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

/** 环境切换：分段控件，比嵌套 card 页签更轻 */
export const envSwitchClass =
  'inline-flex shrink-0 gap-0.5 rounded-lg border border-border-light bg-background-subtle p-0.75';

export const envSwitchItemClass =
  'cursor-pointer rounded-base border-0 px-3.5 py-1.25 text-[13px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary';
export const envSwitchItemIdleClass = 'bg-transparent text-foreground hover:text-foreground-emphasis';
export const envSwitchItemActiveClass = 'bg-primary/15 font-semibold text-primary';

export const headerRowClass = 'mb-2 flex gap-2';

/** 关联样式：有序列表，越靠后优先级越高 */
export const styleSetRowClass =
  'flex items-center gap-3 rounded-lg border border-border-light bg-background-subtle px-3.5 py-2.5 transition-colors hover:border-primary/30';

export const styleSetPriorityClass =
  'flex size-6 shrink-0 items-center justify-center rounded-md bg-primary/10 text-xs font-semibold tabular-nums text-primary';
/** 两行结构：第一行名称 / 编码 / 模式，第二行条目数与描述 —— 名称不再被长描述挤成多行 */
export const styleSetMainClass = 'flex min-w-0 flex-1 flex-col gap-1';
export const styleSetTitleRowClass = 'flex min-w-0 items-center gap-2';
export const styleSetNameClass = 'truncate text-[13px] font-medium text-foreground-emphasis';
export const styleSetMetaClass = 'flex min-w-0 items-center gap-1.5 text-xs leading-4.5 text-foreground-secondary';
export const styleSetDescClass = 'truncate';
export const styleSetActionsClass = 'flex shrink-0 items-center gap-0.5';

/** 未关联时的占位：纯文字，避免和下面的虚线「添加」框抢视觉 */
export const styleSetPlaceholderClass = 'px-4 py-6 text-center text-xs text-foreground-secondary';

/** 关联样式工具条（虚线框 = 可添加）：ElSelect 自带宽度（EP 样式未分层），用 `!` 覆盖 */
export const styleSetToolbarClass =
  'mt-3 flex flex-wrap items-center gap-2.5 rounded-lg border border-dashed border-border bg-background-subtle/50 p-3';
export const styleSetSelectClass = 'w-65!';
