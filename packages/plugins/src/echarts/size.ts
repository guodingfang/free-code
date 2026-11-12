/** 零尺寸容器上 echarts.init / setOption 会画出空白（隐藏 Tab、收起面板），调用方应先跳过。 */
export function hasRenderableSize(element: { clientWidth: number; clientHeight: number } | null | undefined): boolean {
  return !!element && element.clientWidth > 0 && element.clientHeight > 0;
}
