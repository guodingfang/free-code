export type ClassValue = string | number | false | null | undefined;

/**
 * Tailwind 类名合并（过滤假值 + 空格）；不要用 `text-${color}` 拼接。
 */
export function cn(...values: ClassValue[]): string {
  return values.filter((value): value is string | number => value !== false && value != null && value !== '').join(' ');
}
