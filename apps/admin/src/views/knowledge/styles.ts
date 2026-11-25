export { mutedClass } from '@/components/list/styles';

export const formGridClass = 'grid grid-cols-2 gap-x-4 gap-y-3 max-[720px]:grid-cols-1';

export const fieldClass = 'flex min-w-0 flex-col gap-1.5';

export const fieldLabelClass = 'flex items-center gap-[3px] text-xs leading-4 text-foreground-secondary';

export const requiredMarkClass = 'text-danger';

export const fieldHintClass = 'text-[11px] leading-4 text-foreground-secondary';

/** 上传格式说明：格式 / 体积是硬约束，必须常驻可见，不能只挂在标签问号里 */
export const uploadRuleClass =
  'flex flex-col gap-1 rounded-base border border-border-light bg-background-subtle/40 px-3.5 py-2.5 text-[11.5px] leading-4.5 text-foreground-secondary';
export const uploadRuleRowClass = 'flex items-start gap-1.5';
export const uploadRuleIconClass = 'mt-0.5 size-3.5 shrink-0';

export const fullRowClass = 'col-span-full';

export const codeTextareaClass = '[&_textarea]:font-mono! [&_textarea]:text-xs! [&_textarea]:leading-[1.6]!';

export const descriptionTextClass =
  'block overflow-hidden text-ellipsis whitespace-nowrap text-[12px] text-foreground-secondary';

export { tagListClass } from '@/components/list/styles';

export const monoTextClass = 'font-mono text-[11px] leading-4 text-foreground-secondary';

/** 表格里的标题按钮：比默认正文更像可点的入口，同时不破坏行高 */
export const rowTitleClass =
  'block max-w-full cursor-pointer truncate border-0 bg-transparent p-0 text-left text-[13px] font-medium text-foreground-emphasis transition-colors hover:text-primary';

export const sectionTitleClass = 'text-[13px] font-semibold text-foreground-emphasis';

export const sectionHintClass = 'text-[11px] leading-4 text-foreground-secondary';

export const dividerClass = 'border-t border-border-light';

/** 检索结果卡片：悬停只提亮边框，避免整块背景跳动 */
export const resultCardClass =
  'rounded-base border border-border-light bg-background-subtle/40 p-3 transition-colors hover:border-primary/40';

/** 检索结果序号：让「第几条」在长列表里可扫读 */
export const rankBadgeClass =
  'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-background-subtle text-[11px] text-foreground-secondary';

export { copyIconButtonClass } from '@/style/detail-layout';

export const detailPreClass =
  'm-0 max-h-[320px] overflow-auto whitespace-pre-wrap wrap-break-word rounded-base border border-border-light bg-background-subtle/40 p-3 font-mono text-[11px] leading-5 text-foreground';

/** 小分段切换（输入引用 / 输出引用等）：用 Button 渲染，EP 未分层样式需 `!` 覆盖 */
export const segmentGroupClass = 'inline-flex gap-0.5 rounded-lg border border-border-light bg-background-subtle p-0.5';
export const segmentItemClass =
  'cursor-pointer rounded-base! border-0! px-2.5! py-1! text-[12px]! leading-5! transition-colors';
export const segmentItemIdleClass = 'bg-transparent! text-foreground-secondary! hover:text-foreground-emphasis!';
export const segmentItemActiveClass = 'bg-background-white! font-medium! text-primary! hover:text-primary! shadow-sm';
