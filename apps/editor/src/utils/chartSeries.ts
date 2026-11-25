/**
 * ChartPro 图表数据的纯逻辑：拖拽排序的搬运、可拖判定、脚本锁判定与展示模型。
 *
 * 不 import `@/api` 与任何组件：测试侧 `@/*` 指向 editor，
 * 引了类型就会把整条 editor 依赖拖进 `typecheck:tests`。
 */

// 搬运实现与表格列共用，见 ./orderable；此处重导出保持既有调用点与单测不变
export { moveItem } from './orderable';

import { isStructureScriptLocked } from '@free-code/ui/src/CanvasTool/sortRows';

// 展示模型与入口判定来自 @free-code/ui 的 CanvasTool：editor 与 renderer 只有一份实现
export { chartOrderSections as chartSeriesSections, hasSortableSeries } from '@free-code/ui/src/CanvasTool/sortRows';

/**
 * 结构脚本是否接管了 grids（editor 侧固定看 gridsScript 两个键）。
 *
 * ⚠️ `resolveConfig` 在脚本启用时会用脚本产出**覆盖** `config.props.grids`，
 * 此时改动配置里的顺序不会反映到画布，必须提示并禁用。
 */
export function isChartSeriesScriptLocked(props: unknown): boolean {
  return isStructureScriptLocked(props, 'gridsScript', 'gridsScriptEnabled');
}

/**
 * 切换某条系列的静态显隐。
 *
 * 三态语义（与运行时 `resolveSeriesVisible` 一致）：
 * - 点击当前"显示中" → 写 `false`（强制隐藏，压过接口）
 * - 点击当前"已隐藏" → 写 `true`（强制显示，压过接口）
 * - 想回到"跟随接口"用 `resetSeriesVisible`
 */
export function toggleSeriesVisible(grids: unknown, gridIndex: number, seriesIndex: number): boolean {
  const grid = Array.isArray(grids) ? (grids[gridIndex] as any) : undefined;
  const series = grid?.series;
  if (!Array.isArray(series)) return false;
  const item = series[seriesIndex];
  if (!item || typeof item !== 'object') return false;
  item.visible = item.visible === false;
  return true;
}

/** 清除静态显隐，回到「跟随接口 configField」 */
export function resetSeriesVisible(grids: unknown, gridIndex: number, seriesIndex: number): boolean {
  const grid = Array.isArray(grids) ? (grids[gridIndex] as any) : undefined;
  const series = grid?.series;
  if (!Array.isArray(series)) return false;
  const item = series[seriesIndex];
  if (!item || typeof item !== 'object') return false;
  delete item.visible;
  return true;
}

/** 该系列当前是否显示：未设置时按「显示」处理（与运行时一致） */
export function isSeriesVisible(item: { visible?: boolean } | null | undefined): boolean {
  return item?.visible !== false;
}

/** 是否被接口字段接管过显隐（用于提示"静态开关会压过接口"，未设置时为 false） */
export function hasExplicitVisible(item: { visible?: boolean } | null | undefined): boolean {
  return typeof item?.visible === 'boolean';
}
