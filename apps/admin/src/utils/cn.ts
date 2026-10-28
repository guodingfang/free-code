/** 可传给 cn 的类名值 */
export type ClassValue = string | number | false | null | undefined;

/**
 * 合并 Tailwind 类名：只过滤假值 + 空格连接，不做冲突消解（需要时再换 tailwind-merge）。
 * ⚠️ Tailwind v4 靠扫描完整字面量生成 CSS，不要用 `text-${color}` 拼接构造类名。
 */
export function cn(...values: ClassValue[]): string {
  return values.filter((value): value is string | number => value !== false && value != null && value !== '').join(' ');
}
