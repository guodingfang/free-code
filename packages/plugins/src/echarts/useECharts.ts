import { ref, watch, onMounted, onUnmounted, onActivated, shallowRef, type Ref } from 'vue';
import { useResizeObserver } from '@vueuse/core';
import echarts from './setup';
import { hasRenderableSize } from './size';
import { buildTokenTheme, readScopeMode, resolvePalette } from './theme';
import type { EChartsOption } from 'echarts';

/** 图表配置可写 `var(--token, 兜底值)`：ECharts canvas 不解析 CSS 变量，绘制前按当前作用域解析成具体值。 */
function resolveCssVariables(value: string, element: HTMLElement): string {
  if (!value.includes('var(')) return value;
  const computedStyle = getComputedStyle(element);
  return value.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^)]*))?\)/g, (match, name: string, fallback?: string) => {
    const resolved = computedStyle.getPropertyValue(name).trim();
    return resolved || fallback?.trim() || match;
  });
}

function resolveTokenValues<T>(value: T, element: HTMLElement): T {
  if (typeof value === 'string') return resolveCssVariables(value, element) as T;
  if (Array.isArray(value)) return value.map((item) => resolveTokenValues(item, element)) as T;
  if (value && typeof value === 'object') {
    const result: Record<string, unknown> = {};
    Object.entries(value as Record<string, unknown>).forEach(([key, item]) => {
      result[key] = resolveTokenValues(item, element);
    });
    return result as T;
  }
  return value;
}

/** 在 ThemeProvider 作用域内用现算 token 主题，否则退回 JSON 主题（按亮暗） */
function resolveChartTheme(container: HTMLElement): { theme: string | Record<string, unknown>; key: string } {
  if (!container.closest('[data-theme-scope]')) {
    const mode = readScopeMode(container);
    return { theme: mode, key: `mode:${mode}` };
  }
  const theme = buildTokenTheme(container);
  // 主题对象字段顺序固定，序列化结果可直接当「token 指纹」比较
  return { theme, key: JSON.stringify(theme) };
}

export function useECharts(getOption: () => EChartsOption) {
  const containerRef: Ref<HTMLDivElement | null> = ref(null);
  const chartRef = shallowRef<ReturnType<typeof echarts.init> | null>(null);
  let rawOption: EChartsOption = {};
  /** 当前实例的主题指纹：token 或亮暗变化就重建实例，否则只更新 option */
  let currentThemeKey = '';
  /** 已做过一次全量 setOption 的实例才能走增量合并，否则首次仍要用 notMerge 清掉旧状态 */
  let rendered = false;
  let observer: MutationObserver | null = null;
  /** 容器脱离文档期间被推迟的渲染（见 renderChart 里的说明） */
  let renderPending = false;
  /** 建实例时容器是否在全屏元素内：决定 tooltip 的挂载容器，变化后必须重建 */
  let chartInFullscreen = false;

  const isInFullscreen = (container: HTMLElement): boolean => {
    const fullscreen = typeof document === 'undefined' ? null : document.fullscreenElement;
    return !!fullscreen && fullscreen.contains(container);
  };

  const buildOption = (option: EChartsOption): EChartsOption => {
    const container = containerRef.value;
    if (!container) return option;
    const resolved = resolveTokenValues(option, container);
    if (resolved.color == null) {
      const palette = resolvePalette(container);
      if (palette) resolved.color = palette;
    }
    return resolved;
  };

  const createChart = (theme: string | Record<string, unknown>, themeKey: string) => {
    if (!containerRef.value) return;
    chartRef.value?.dispose();
    chartRef.value = echarts.init(containerRef.value, theme);
    currentThemeKey = themeKey;
    chartRef.value.setOption(buildOption(rawOption), true);
    rendered = true;
  };

  /**
   * 后续更新走 merge + replaceMerge：全量 notMerge 会把整份配置当成新图表，改个标题都会重播入场动画；
   * replaceMerge 又必须点名可变的组件族，否则删掉的系列 / 轴会残留在图上。
   */
  const replaceMergeKeys = ['series', 'xAxis', 'yAxis', 'grid', 'title', 'legend', 'dataZoom'];

  const renderChart = (nextOption: EChartsOption) => {
    if (!containerRef.value) return;
    rawOption = nextOption;
    /*
     * KeepAlive 缓存时容器脱离文档，getComputedStyle 读不到 :root token，`var(--x)` 会原样留下画成灰色；
     * 因此脱离文档期间只记下待画，等 onActivated 挂回后再画。
     */
    if (!containerRef.value.isConnected) {
      renderPending = true;
      return;
    }
    // 隐藏 Tab / 收起的容器 clientWidth=0，此时 init 出来的实例尺寸为 0，后续 resize 也不会自己补画
    if (!hasRenderableSize(containerRef.value)) {
      renderPending = true;
      return;
    }
    renderPending = false;
    const { theme, key } = resolveChartTheme(containerRef.value);
    const inFullscreen = isInFullscreen(containerRef.value);
    if (!chartRef.value || key !== currentThemeKey || inFullscreen !== chartInFullscreen) {
      chartInFullscreen = inFullscreen;
      createChart(theme, key);
      return;
    }
    if (!rendered) {
      chartRef.value.setOption(buildOption(rawOption), true);
      rendered = true;
      return;
    }
    chartRef.value.setOption(buildOption(rawOption), { notMerge: false, replaceMerge: replaceMergeKeys });
  };

  // 主题作用域变化（切亮暗 / 换样式集）：Provider 会更新 data-theme-mode / data-theme-version，需重算 token 主题
  const observeScope = () => {
    const container = containerRef.value;
    if (!container || typeof MutationObserver === 'undefined') return;
    const scope = container.closest('[data-theme-scope]') || document.documentElement;
    observer = new MutationObserver(() => renderChart(rawOption));
    observer.observe(scope, {
      attributes: true,
      attributeFilter: ['data-theme-mode', 'data-theme-version', 'class', 'style'],
    });
  };

  // 亮暗兜底交给 observeScope：没有 ThemeProvider 时它观察的就是 <html> 的 class。
  // 不用 useDark()——它按系统偏好初始化并回写 <html>.dark，图表挂载会改掉整个界面的主题

  watch(
    getOption,
    (nextOption) => {
      renderChart(nextOption);
    },
    { deep: true },
  );

  /** 全屏元素变化：tooltip 挂载容器只在实例初始化时决定，状态不符的图表需要重建 */
  const handleFullscreenChange = () => {
    if (!containerRef.value || !chartRef.value) return;
    renderChart(rawOption);
  };

  // 自适应尺寸；顺带兜底：脱离文档 / 零尺寸期间被推迟的渲染，等容器可绘制后补上
  useResizeObserver(containerRef, () => {
    const container = containerRef.value;
    if (!container || !container.isConnected || !hasRenderableSize(container)) return;
    if (renderPending) renderChart(rawOption);
    else chartRef.value?.resize?.();
  });

  onMounted(() => {
    renderChart(getOption());
    observeScope();
    document.addEventListener('fullscreenchange', handleFullscreenChange);
  });

  // KeepAlive 重新挂回文档：补画被推迟的那一次
  onActivated(() => {
    if (renderPending) renderChart(rawOption);
  });

  onUnmounted(() => {
    observer?.disconnect();
    observer = null;
    document.removeEventListener('fullscreenchange', handleFullscreenChange);
    chartRef.value?.dispose();
  });

  return { containerRef, chartRef, getChart: () => chartRef.value };
}
