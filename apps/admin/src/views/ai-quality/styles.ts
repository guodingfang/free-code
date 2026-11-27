/** 生成质量看板样式：admin 自家 Tailwind utilities + 语义 token，与数据看板同一套层级语言。 */

export const heroMetaClass =
  'inline-flex items-center gap-1 rounded-full border border-border-light bg-background-white/80 px-2 py-0.5 text-[11px] leading-4 text-foreground-secondary';
/** 页面定位说明：业务用户容易把「还没跑评测」当成服务异常，必须在页头先讲清楚 */
/** 指标卡：四列，窄屏折成两列 */
/** 面板卡：标题 / 描述 / 右上动作 / 内容 */
export const panelCardClass = 'flex min-w-0 flex-col rounded-xl border border-border-light bg-background-white p-5';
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
/* ==================== 新增页签（成长趋势 / 组件知识 / 范例池 / 演进变体） ==================== */

/** 页签内的行容器：与 §contentClass 同款，页签自己也可能要分组 */
/** 时间范围切换：三档胶囊 */
/** 状态徽标（变体状态机 / 偏差严重度共用）：颜色由调用方按语义选 */
export const stateBadgeBase =
  'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-[1px] text-[11px] font-medium leading-4.5';

/** 偏差对照：声明 → 实际 */
export const compareRowClass = 'flex items-center gap-1.5 text-[12px]';
export const declaredTypeClass =
  'rounded bg-background-subtle px-1.5 py-px font-mono text-[11px] text-foreground-secondary';
export const observedTypeClass = 'rounded bg-warning/10 px-1.5 py-px font-mono text-[11px] font-medium text-warning';
export const arrowClass = 'text-foreground-disabled';

/** 行下方的系统建议：弱化但仍可读 */
export const hintLineClass = 'mt-1 text-[11px] leading-4 text-foreground-secondary';

/** 检索结果 / 变体列表的卡片行 */
export const resultRowClass =
  'flex flex-col gap-2 rounded-base border border-border-light bg-background p-3.5 transition-colors';

/** 变体正文：一段提示词片段，等宽更好读 */
export const variantContentClass =
  'rounded-base bg-background-subtle/50 px-2.5 py-2 font-mono text-[11.5px] leading-5 text-foreground whitespace-pre-wrap wrap-break-word';

/** 指标对照表：左右两臂 + 差值 */
export const metricGridClass = 'grid grid-cols-3 gap-2';
export const metricCellClass = 'flex flex-col gap-0.5 rounded-base bg-background-subtle/60 px-3 py-2';
export const metricLabelClass = 'text-[11px] leading-4 text-foreground-secondary';
export const metricValueClass = 'text-[15px] font-semibold leading-5 tabular-nums text-foreground-emphasis';

/** 权限不足 / 功能关闭的提示条（比 noticeClass 更弱） */
export const inlineNoticeClass =
  'flex flex-wrap items-center gap-2 rounded-base border border-warning/30 bg-warning/[0.08] px-3 py-2 text-[11.5px] leading-4.5 text-foreground';

/** 需要干预的事实用 warn / danger 胶囊，挂在页头 badge 旁，不占独立一行 */
export const tabChipWarnClass =
  'inline-flex items-center gap-1 rounded-full bg-warning/10 px-2 py-[1px] text-[11px] leading-4.5 text-warning';

/* ==================== KPI 条（贴边、不用独立卡片） ==================== */

/** 指标条：直接铺在列表面板里，靠分隔线而不是边框/阴影分组 */
export const kpiStripClass =
  'grid shrink-0 grid-cols-2 divide-x divide-border-light border-b border-border-light sm:grid-cols-3 xl:grid-cols-5';
export const kpiStripClass3 =
  'grid shrink-0 grid-cols-1 divide-x divide-border-light border-b border-border-light sm:grid-cols-3';

export const kpiStripClass4 =
  'grid shrink-0 grid-cols-2 divide-x divide-border-light border-b border-border-light sm:grid-cols-4';
/**
 * 指标条单元格：刻意收窄留白。
 * 之前 `px-5 py-4` + 22px 数字 + 两行提示，一格接近 110px 高，
 * 一屏只能放下指标条，看不出「一屏给结论」的意义。
 */
export const kpiStripCellClass = 'flex min-w-0 flex-col gap-0.5 px-4 py-2.5';
export const kpiStripValueClass =
  'text-[19px] font-semibold leading-tight tabular-nums tracking-tight text-foreground-emphasis';

/**
 * KPI 条之后的内容区：KPI 条是贴边的 strip，紧随其后的模块必须有统一的上下/左右留白，
 * 否则卡片会直接贴住 KPI 条与面板边缘，整页看起来像被压扁。
 */
export const panelContentClass = 'flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5 editor-thin-scroll';

/** 面板内的正文区（表格之外的内容用它留边距） */
export const panelSectionClass = 'min-h-0 flex-1 overflow-y-auto px-5 py-4 editor-thin-scroll';
export const panelFooterTipClass =
  'flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-t border-border-light px-5 py-2.5 text-[11px] leading-4 text-foreground-disabled';
