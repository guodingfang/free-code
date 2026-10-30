/** Tailwind 类名合并：过滤假值 + 空格拼接（与 editor / admin 的实现一致，需要冲突消解再换 tailwind-merge） */
export function cn(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ');
}
