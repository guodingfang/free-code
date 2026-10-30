// Iconify 图标名格式为 `prefix:name`（如 "lucide:search"），以冒号分隔。
export function isIconifyName(value: unknown): value is string {
  return typeof value === 'string' && value.includes(':');
}
