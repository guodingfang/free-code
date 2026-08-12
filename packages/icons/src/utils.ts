/**
 * 判断字符串是否为 Iconify 图标名（如 "mdi:home"、"ep:edit"、"lucide:search"）。
 * Iconify 名称格式为 `prefix:name`，包含冒号分隔符。
 */
export function isIconifyName(val: unknown): val is string {
  return typeof val === 'string' && val.includes(':');
}
