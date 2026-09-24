/**
 * 判断字符串是否为 Iconify 图标名（如 "mdi:home"、"ep:edit"、"lucide:search"）。
 * Iconify 名称格式为 `prefix:name`，包含冒号分隔符。
 */
export function isIconifyName(value: unknown): value is string {
  return typeof value === 'string' && value.includes(':');
}
