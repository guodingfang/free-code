/**
 * TablePro 列的纯逻辑：展示模型与显隐切换。
 *
 * 与 chartSeries 同一套约定：不 import `@/api`、不 import 组件，
 * 测试侧 `@/*` 指向 editor，引了类型就会拖进 `typecheck:tests`。
 */

// 展示模型与入口判定来自 @free-code/ui 的 CanvasTool：editor 与 renderer 只有一份实现
export { columnOrderRows as tableColumnRows, hasSortableColumns } from '@free-code/ui/src/CanvasTool/sortRows';

/** 该列当前是否显示：未设置时按「显示」处理（与运行时一致） */
export function isColumnVisible(column: { visible?: boolean } | null | undefined): boolean {
  return column?.visible !== false;
}

/** 切换静态显隐：显示中 → false（强制隐藏），已隐藏 → true（强制显示） */
export function toggleColumnVisible(columns: unknown, index: number): boolean {
  const list = Array.isArray(columns) ? columns : [];
  const column = list[index] as any;
  if (!column || typeof column !== 'object') return false;
  column.visible = column.visible === false;
  return true;
}

/** 清除静态显隐，回到「跟随接口 configField」 */
export function resetColumnVisible(columns: unknown, index: number): boolean {
  const list = Array.isArray(columns) ? columns : [];
  const column = list[index] as any;
  if (!column || typeof column !== 'object') return false;
  delete column.visible;
  return true;
}
