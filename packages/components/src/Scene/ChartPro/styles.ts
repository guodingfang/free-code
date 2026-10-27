/** 绑定 API 时的加载 / 错误覆盖层 */
export const overlayStyle: Record<string, string> = {
  position: 'absolute',
  inset: '0',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontSize: '13px',
  color: 'var(--foreground-color-secondary)',
  background: 'color-mix(in srgb, var(--background-color) 60%, transparent)',
};
