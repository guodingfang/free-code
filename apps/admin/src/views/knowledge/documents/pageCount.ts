/**
 * 「共 N 页」的口径。
 * 单独成文件、不 import `@/api`：测试侧 `@/*` 指向 editor，带进请求客户端链会解析失败。
 */
export function resolvePageCount(
  pageCount: number | null | undefined,
  pageEnds: Array<number | null | undefined>,
): number | null {
  if (pageCount != null && pageCount > 0) return pageCount;
  const max = pageEnds.reduce<number>((acc, value) => (value != null && value > acc ? value : acc), 0);
  return max > 0 ? max : null;
}
