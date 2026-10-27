export const gridClass = 'grid grid-cols-2 gap-x-4 gap-y-3 max-[720px]:grid-cols-1';

export const fullRowClass = 'col-span-full';

export const fieldClass = 'flex flex-col gap-1.5 min-w-0';

export const fieldLabelClass = 'flex gap-[3px] text-xs leading-4 text-foreground-secondary';

export const requiredClass = 'text-danger';

export const switchRowClass = 'flex items-center gap-2 h-8';

export const switchTextClass = 'text-[13px] text-foreground';

export const sectionClass = 'mt-4';

export const sectionHeaderClass = 'flex items-center gap-2 mb-2.5';

export const sectionTitleClass = 'text-[13px] font-semibold text-foreground-emphasis';

export const sectionMetaClass = 'text-xs text-foreground-secondary';

export const sectionSpacerClass = 'flex-1';

/** ElInput textarea 内部节点自带字号，utilities 需要 ! 才能覆盖 */
export const codeTextareaClass = '[&_textarea]:font-mono! [&_textarea]:text-xs! [&_textarea]:leading-[1.6]!';

export const mockPreviewTextClass = 'm-0 px-3 py-2.5 font-mono text-xs leading-[1.6] whitespace-pre-wrap break-all';

export const mockPreviewBoxClass = 'mt-1.5 border border-border-light rounded-base bg-background-subtle';

export const headerListClass = 'p-2 border border-border-light rounded-base bg-background-subtle';

export const headerEmptyClass = 'py-3 text-center text-xs text-[var(--el-text-color-placeholder)]';

export const headerRowClass =
  'flex items-center gap-2 px-2 py-1.5 mb-1.5 border border-border-light rounded-base bg-background-white last:mb-0';

export const headerKeyInputClass = 'w-[38%]!';

export const headerValueInputClass = 'flex-1 min-w-0';

export const basicGridClass =
  'grid grid-cols-3 gap-x-4 gap-y-3 pb-3.5 border-b border-border-light max-[900px]:grid-cols-2';

export const interceptorHintClass = 'mb-2 text-xs leading-[18px] text-foreground-secondary';

export const mockPreviewToggleClass = 'mt-1.5';
