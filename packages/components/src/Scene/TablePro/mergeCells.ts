/**
 * 合并单元格：把「相邻且值相同」的行纵向合并。
 *
 * 目标项目的结算报表用 `span-method` 手写这个逻辑（首列按租户/单元合并），
 * 低代码页面里不能写函数，所以收成列级开关：列上配 `mergeSame`，
 * 该列相邻同值的行就合成一格。
 *
 * 只合并**当前页**的数据：跨页合并会让分页后的表格对不上（第 2 页第一行
 * 跟第 1 页最后一行同值时，两边都算不出正确的 rowspan）。
 */

/** 判断参与合并的字段：列上没单独配 `mergeBy` 就用列自己的 field */
export function resolveMergeField(column: any): string {
  if (!column?.mergeSame) return '';
  const by = String(column.mergeBy ?? '').trim();
  if (by) return by;
  return typeof column.field === 'string' ? column.field : '';
}

/** 一列里所有要合并的项（按字段），供 spanMethod 快速判断 */
export function collectMergeFields(columns: unknown): string[] {
  const fields: string[] = [];
  const walk = (list: any) => {
    if (!Array.isArray(list)) return;
    list.forEach((column) => {
      if (Array.isArray(column?.children)) {
        walk(column.children);
        return;
      }
      const field = resolveMergeField(column);
      if (field && !fields.includes(field)) fields.push(field);
    });
  };
  walk(columns);
  return fields;
}

/**
 * 单个单元格的合并跨度。
 *
 * - 与上一行同值 → `rowspan: 0`（vxe 收到 0 会渲染空元素，看起来就是被合并了）
 * - 否则数出连续同值的行数作为 rowspan
 */
export function resolveRowSpan(rows: any[], field: string, rowIndex: number): number {
  if (!field || !Array.isArray(rows) || rowIndex < 0 || rowIndex >= rows.length) return 1;
  const valueOf = (index: number) => rows[index]?.[field];
  if (rowIndex > 0 && valueOf(rowIndex - 1) === valueOf(rowIndex)) return 0;
  let span = 1;
  while (rowIndex + span < rows.length && valueOf(rowIndex + span) === valueOf(rowIndex)) span += 1;
  return span;
}

/**
 * 生成 vxe 的 `spanMethod`。
 *
 * `getRows` 用 getter：表格数据是响应式来源，闭包里取一次会把合并结果锁在首帧。
 */
export function buildSpanMethod(
  columns: unknown,
  getRows: () => any[],
): ((params: any) => { rowspan: number; colspan: number }) | undefined {
  const fields = collectMergeFields(columns);
  if (!fields.length) return undefined;
  // 按 field 建索引：spanMethod 拿到的是 vxe 的 column 对象，用 field 对回配置最稳
  const byField = new Map<string, string>();
  const index = (list: any) => {
    if (!Array.isArray(list)) return;
    list.forEach((column) => {
      if (Array.isArray(column?.children)) {
        index(column.children);
        return;
      }
      const mergeField = resolveMergeField(column);
      if (mergeField && typeof column.field === 'string') byField.set(column.field, mergeField);
    });
  };
  index(columns);

  return (params: any) => {
    const field = typeof params?.column?.field === 'string' ? params.column.field : '';
    const mergeField = byField.get(field);
    if (!mergeField) return { rowspan: 1, colspan: 1 };
    const rowspan = resolveRowSpan(getRows(), mergeField, Number(params?.rowIndex ?? -1));
    // 0 必须原样返回：vxe 靠它判断「这一格已被合并」
    return { rowspan, colspan: rowspan === 0 ? 0 : 1 };
  };
}
