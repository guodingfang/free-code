/**
 * 右侧配置面板（属性 / 样式 / 数据）共用的 Tailwind 类名。
 *
 * 只放面板内部的「行距、卡片、小按钮」这类反复出现的口径，控件本身仍由各面板自行组合。
 * 一行 = `px-4 mb-3`；成对字段 = `grid grid-cols-2 gap-2 px-4 mb-3`，
 * 与吸顶分组标题（PanelTitle 的 16px 内边距）对齐。
 */

/** 单行字段（占满面板宽度） */
export const rowClass = 'px-4 mb-3';

/** 成对字段：定位/溢出、字重/对齐这类紧凑控件并排，减少滚动（带单位框的 InputUnit 不放进来） */
export const pairClass = 'grid grid-cols-2 gap-2 px-4 mb-3';

/** 分组标题下的第一块内容：与吸顶标题之间留一点呼吸 */
export const sectionBodyClass = 'pt-1';

/** 说明文字（次要色，11.5px，贴在一行的下方） */
export const hintClass = 'text-[11.5px] leading-[1.6] text-foreground-secondary';

/** 更弱的提示（未配置、留空继承等） */
export const mutedHintClass = 'text-[11px] leading-[1.6] text-foreground-disabled';

/** 卡片：白底 + 细边，用于转换规则、数据预览、效果配置 */
export const cardClass = 'border border-border-light rounded-lg bg-background-white overflow-hidden';

/** 次级底色块：只读摘要（绑定信息等） */
export const subtleCardClass =
  'flex items-center gap-2 px-2.5 py-2 rounded-lg border border-border-light bg-background-subtle';

/** 卡片头：标题 + 右侧操作 */
export const cardHeaderClass =
  'flex items-center gap-2 h-8 px-2.5 border-b border-border-light bg-background-subtle text-[12px] font-semibold text-foreground';

/** 图标按钮（编辑/删除/关闭等行内操作）：24px 方形，hover 才有底色 */
export const iconButtonClass =
  'inline-flex items-center justify-center shrink-0 w-6 h-6 p-0 border-0 rounded-md bg-transparent text-foreground-secondary cursor-pointer transition-colors duration-150 hover:bg-background-hover hover:text-foreground-emphasis focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--border-color-focus)]';

/** 危险图标按钮：hover 转红底红字 */
export const dangerIconButtonClass =
  'inline-flex items-center justify-center shrink-0 w-6 h-6 p-0 border-0 rounded-md bg-transparent text-foreground-secondary cursor-pointer transition-colors duration-150 hover:bg-[color-mix(in_srgb,var(--danger-color)_12%,transparent)] hover:text-danger focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--border-color-focus)]';

/** 虚线「添加」按钮：整行宽，弱化到不抢内容的注意力 */
export const addButtonClass =
  'inline-flex items-center justify-center gap-1.5 w-full h-8 px-2 rounded-lg border border-dashed border-border-strong bg-transparent font-[inherit] text-[12px] text-foreground-secondary cursor-pointer transition-colors duration-150 hover:border-primary hover:bg-[color-mix(in_srgb,var(--primary-color)_6%,transparent)] hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--border-color-focus)] disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:border-border-strong disabled:hover:bg-transparent disabled:hover:text-foreground-secondary';

/** 小胶囊标记（类型 / 状态 / 序号） */
export const pillClass =
  'inline-flex items-center gap-1 shrink-0 h-5 px-1.5 rounded-full bg-background-subtle text-[10.5px] leading-5 text-foreground-secondary whitespace-nowrap';

/** 运行时状态点 */
export const dotClass = 'inline-block shrink-0 w-1.5 h-1.5 rounded-full';
