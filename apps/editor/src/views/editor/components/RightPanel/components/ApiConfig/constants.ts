/** 选中的数据源类型 */
export type SourceKind = 'none' | 'api' | 'dict';

/** 数据源状态：加载中 / 失败 / 就绪 / 暂无数据 */
export type StatusTone = 'success' | 'warning' | 'danger' | 'muted';

/** 状态点 / 文字的语义色 */
export const TONE_DOT: Record<StatusTone, string> = {
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  muted: 'bg-foreground-disabled',
};
export const TONE_TEXT: Record<StatusTone, string> = {
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
  muted: 'text-foreground-disabled',
};
