/**
 * 空单元格占位：接口返回的行里某列取值为空时显示什么。
 *
 * 用列级 formatter 实现，不改写 data —— 改写会让排序、取值、导出全变成占位符。
 * 留空（含全空白）表示不显示，此时不挂 formatter，保持 vxe 默认渲染。
 */

/** 只有真的「空」才替换：0 / false / 空对象是有效值，不能被当成空 */
export function isEmptyCellValue(value: unknown): boolean {
  return value === undefined || value === null || value === '';
}

/** 占位符归一：非字符串或全空白都算「未配置」 */
export function resolveEmptyCellText(value: unknown): string {
  return typeof value === 'string' && value.trim() ? value : '';
}

/** 功能列（序号 / 勾选 / 展开）没有取值语义，不参与占位 */
const NON_DATA_COLUMN_TYPES = new Set(['seq', 'checkbox', 'radio', 'expand']);

export function needsEmptyCellFormatter(column: { field?: unknown; type?: unknown }, placeholder: string): boolean {
  if (!placeholder) return false;
  if (!column.field) return false;
  return !NON_DATA_COLUMN_TYPES.has(String(column.type ?? ''));
}

/** 生成 vxe 列 formatter；非空值原样返回，交给 vxe 自己格式化 */
export function makeEmptyCellFormatter(placeholder: string) {
  return ({ cellValue }: { cellValue: unknown }) => (isEmptyCellValue(cellValue) ? placeholder : (cellValue as any));
}
