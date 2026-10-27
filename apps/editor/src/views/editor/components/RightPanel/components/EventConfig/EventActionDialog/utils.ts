/** 提示里展示的默认值 / 当前值（超长截断，避免撑破弹窗） */
export const formatValue = (value: any) => {
  if (value === undefined) return 'undefined';
  const text = typeof value === 'string' ? `"${value}"` : JSON.stringify(value);
  const result = text === undefined ? String(value) : text;
  return result.length > 80 ? `${result.slice(0, 80)}…` : result;
};
