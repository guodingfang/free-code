/**
 * 前端分页切片。
 *
 * 目标项目的 `fx-table` 是前端切页（接口返回全量、`index: { page, pageSize }` 由表格自己切），
 * 所以 TablePro 也按同一语义做，而不是要求后端分页。
 *
 * 越界统一收敛：当前页小于 1 按 1 算，超过末页按末页算——否则删掉最后一页的数据后
 * 会看到一张空表，还得分页组件再点一次才有内容。
 */
export function sliceByPage<T>(rows: T[], pageSize: number, currentPage: number): T[] {
  const size = Number(pageSize) || 0;
  if (!size || size < 1) return rows;
  const totalPages = Math.max(1, Math.ceil(rows.length / size));
  const page = Math.min(totalPages, Math.max(1, Math.floor(Number(currentPage) || 1)));
  const start = (page - 1) * size;
  return rows.slice(start, start + size);
}

/** 总页数；至少 1 页，空数据也如此（分页组件不该显示 0 页） */
export function pageCount(total: number, pageSize: number): number {
  const size = Number(pageSize) || 0;
  if (!size || size < 1) return 1;
  return Math.max(1, Math.ceil(Number(total || 0) / size));
}
