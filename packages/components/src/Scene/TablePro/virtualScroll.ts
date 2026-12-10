/**
 * 虚拟滚动的开关计算（vxe `virtualYConfig`）。
 *
 * 三条硬约束，写错就是「开了没效果」或控制台报错：
 * 1. `gt` 必须显式给值——vxe 用 `gt > -1` 判是否启用，缺省会当成关闭；
 * 2. 表格必须有 `height` / `maxHeight`，否则没有可视窗口可算，vxe 会直接 error 日志；
 * 3. 列里有 `type="expand"` 时冲突（vxe 要求展开模式 combined），此时不启用。
 */

export interface VirtualScrollOptions {
  enabled?: unknown;
  threshold?: unknown;
  /** 表格是否已设置高度或最大高度（vxe 的硬性前提） */
  hasHeight?: boolean;
  /** 是否存在展开列 */
  hasExpandColumn?: boolean;
}

export interface VirtualYConfig {
  enabled: true;
  gt: number;
}

export const DEFAULT_VIRTUAL_SCROLL_THRESHOLD = 100;

/**
 * 阈值归一：非负有限数才生效，其余回落默认。
 *
 * 空串要单独排除 —— `Number('')` 是 0，会把「没填」当成「始终启用」，和用户意图相反。
 */
export function resolveVirtualScrollThreshold(value: unknown): number {
  if (value === undefined || value === null) return DEFAULT_VIRTUAL_SCROLL_THRESHOLD;
  if (typeof value === 'string' && !value.trim()) return DEFAULT_VIRTUAL_SCROLL_THRESHOLD;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return DEFAULT_VIRTUAL_SCROLL_THRESHOLD;
  return Math.floor(parsed);
}

/** 返回 vxe 的 virtualYConfig；不该启用时返回 undefined（不挂这个 prop） */
export function resolveVirtualYConfig(options: VirtualScrollOptions): VirtualYConfig | undefined {
  if (options.enabled !== true) return undefined;
  if (!options.hasHeight) return undefined;
  if (options.hasExpandColumn) return undefined;
  return { enabled: true, gt: resolveVirtualScrollThreshold(options.threshold) };
}
