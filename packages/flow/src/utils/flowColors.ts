/**
 * 流程编辑器的语义色唯一出处。
 *
 * 能落到语义 token 的颜色一律走 CSS 变量（跟随浅 / 深色与主题色切换），
 * 只有「分类色」（组件容器/叶子、数据源类型、变量引用等）保留固定色相——
 * 它们表达的是类别而不是状态，换主题时不应该跟着变。
 */

/** 半透明底：分类色做标签底时统一用这个比例，浅深色下都不会糊成一块 */
export const soft = (color: string, percent = 14): string => `color-mix(in srgb, ${color} ${percent}%, transparent)`;

export const FLOW_COLORS = {
  /** 数据绑定 / 字段映射（主线） */
  primary: 'var(--primary-color)',
  primarySoft: soft('var(--primary-color)'),
  /** 事件触发（琥珀） */
  trigger: 'var(--warning-color)',
  triggerSoft: soft('var(--warning-color)'),
  /** 触发成功 / 分支 success */
  success: 'var(--success-color)',
  successSoft: soft('var(--success-color)'),
  /** 触发失败 / 字段未命中 */
  danger: 'var(--danger-color)',
  dangerSoft: soft('var(--danger-color)'),
  /** 组件树（嵌套结构，中性虚线） */
  tree: 'var(--border-color-strong)',
  treeSoft: soft('var(--border-color-strong)', 12),
  /** 变量引用（青，分类色） */
  ref: '#13c2c2',
  refSoft: soft('#13c2c2'),
  /** 接口消费（紫，分类色） */
  apiref: '#9b59b6',
  apirefSoft: soft('#9b59b6'),
  /** 组件节点分类：容器 / 叶子 */
  containerAccent: '#7c3aed',
  leafAccent: '#0ea5e9',
  muted: 'var(--foreground-color-secondary)',
  surface: 'var(--background-color-white)',
  border: 'var(--border-color-light)',
} as const;
