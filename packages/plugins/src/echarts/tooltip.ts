/**
 * 浏览器全屏时只渲染全屏元素子树，ECharts 默认把 tooltip 挂到 body 会导致全屏后提示消失。
 * ECharts 的 appendTo 只在实例初始化时求值，所以全屏切换后由 useECharts 重建实例。
 */
export function resolveTooltipAppendTarget(chartDom: HTMLElement | null | undefined): HTMLElement | undefined {
  if (typeof document === 'undefined') return undefined;
  const fullscreen = document.fullscreenElement;
  if (fullscreen && chartDom && fullscreen.contains(chartDom)) return fullscreen as HTMLElement;
  return document.body;
}
