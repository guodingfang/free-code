export const rootClass = 'flex min-h-0 flex-1 flex-col';

export const toolbarClass = 'flex flex-wrap items-center gap-2.5 pb-2.5';

export const toolbarTitleClass = 'text-[15px] font-semibold text-foreground-emphasis';

export const countPillClass =
  'whitespace-nowrap rounded-full bg-primary/10 px-2 py-0.5 text-[12px] leading-[18px] text-primary';

export const toolbarSpacerClass = 'flex-1';

// ElInput 自带未分层的 `width: var(--el-input-width)`（100%），覆盖宽度必须加 !
export const searchClass = 'w-[210px]!';

export const filterSwitchClass =
  'inline-flex cursor-pointer select-none items-center gap-1.5 whitespace-nowrap text-[12px] text-foreground-secondary';

export const bodyClass = 'flex min-h-0 flex-1 overflow-hidden rounded-lg border border-border-light';

// ElScrollbar 根节点本身不设置宽度 / 背景 / 边框，utility 可直接生效
export const navClass = 'w-[184px] shrink-0 border-r border-border-light bg-background-subtle';

export const navInnerClass = 'p-1.5';

export const navItemClass = [
  'mb-0.5 flex w-full cursor-pointer items-center gap-2 rounded-base border-0 bg-transparent px-2 py-[7px]',
  'text-left text-[13px] text-foreground-secondary transition-colors duration-150',
  'hover:bg-background-hover hover:text-foreground-emphasis',
].join(' ');

// 选中态挂在 data-active 变体上：属性选择器权重高于基础 hover，避免同一层 utility 互相覆盖
export const navItemActiveClass = [
  'data-[active=true]:bg-primary/[0.12] data-[active=true]:font-medium data-[active=true]:text-primary',
  'data-[active=true]:hover:bg-primary/[0.12] data-[active=true]:hover:text-primary',
].join(' ');

export const navIconClass = 'size-3.5 shrink-0';

export const navLabelClass = 'min-w-0 flex-1 truncate';

export const navCountClass = 'text-[11px] tabular-nums';

export const navCountIdleClass = 'text-foreground-disabled';

export const navCountModifiedClass = 'text-primary';

export const panelClass = 'min-w-0 flex-1';

// 分组之间的间距由容器的 gap 统一处理（原 `& + &` 的 18px 收敛为 16px）
export const panelInnerClass = 'flex flex-col gap-4 px-4 pt-3.5 pb-4';

export const sectionHeaderClass = 'mb-2 flex items-baseline gap-2';

export const sectionTitleClass = 'text-[15px] font-semibold text-foreground-emphasis';

export const sectionMetaClass = 'text-[12px] text-foreground-secondary';

// 原 max-width: 900px 单列语义，用 Tailwind 的 min-[900px] 变体表达
export const gridClass = 'grid grid-cols-1 gap-x-3 gap-y-2.5 min-[900px]:grid-cols-2';

export const cardClass = [
  'rounded-lg border border-border-light bg-background-white px-2.5 py-2',
  'transition-colors duration-150 hover:border-border',
].join(' ');

// 同 navItemActiveClass：用 data 变体保证选中态的底色 / 描边不被基础 hover 覆盖
export const cardModifiedClass = [
  'data-[modified=true]:border-primary/[0.5] data-[modified=true]:bg-primary/10',
  'data-[modified=true]:hover:border-primary/[0.3]',
].join(' ');

export const cardHeaderClass = 'mb-1.5 flex min-h-5 items-center gap-1.5';

export const cardLabelClass = 'min-w-0 flex-1 truncate text-[12px] font-medium text-foreground-emphasis';

export const modifiedDotClass = 'size-1.5 shrink-0 rounded-full bg-primary';

export const resetButtonClass = [
  'inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-sm border-0 bg-transparent p-0',
  'text-foreground-disabled transition-colors duration-150 hover:bg-primary/10 hover:text-primary',
  '[&>svg]:size-[13px]',
].join(' ');

export const colorRowClass = 'flex items-center gap-1.5';

// ElColorPicker 根节点被 EP 写死为 32×32（size=small 时 24×24），加 ! 才能把取色触发器撑到 28
export const swatchClass = 'size-7! shrink-0';

export const hintClass = 'mt-1.5 truncate text-[11px] leading-4 text-foreground-disabled';

export const keyClass = 'font-mono';

export const emptyClass = 'flex min-h-[180px] items-center justify-center text-[13px] text-foreground-disabled';
