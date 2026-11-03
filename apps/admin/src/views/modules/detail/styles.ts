export * from '@/style/detail-layout';

/** 模块信息头沿用的通用头部类名（定义在共享布局里） */
export {
  detailBackButtonClass as moduleBackButtonClass,
  detailHeaderClass as moduleHeaderClass,
  detailIconClass as moduleIconClass,
  detailMetaClass as moduleMetaClass,
} from '@/style/detail-layout';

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
