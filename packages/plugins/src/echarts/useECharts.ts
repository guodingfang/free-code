import { ref, watch, onMounted, onUnmounted, onActivated, shallowRef, type Ref } from 'vue';
import { useDark } from '@vueuse/core';
import { useResizeObserver } from '@vueuse/core';
import echarts from './setup';
import type { EChartsOption } from 'echarts';

type ChartMode = 'light' | 'dark';

const PALETTE_TOKENS = [
  '--primary-color',
  '--success-color',
  '--warning-color',
  '--danger-color',
  '--info-color',
  '--foreground-color-active',
  '--foreground-color-secondary',
];

/**
 * 图表配置里的颜色/尺寸可以写 `var(--token)`：
 * ECharts 的 canvas 不会解析 CSS 变量，所以绘制前按元素当前作用域解析成具体值。
 */
function resolveCssVariables(value: string, element: HTMLElement): string {
  if (!value.includes('var(')) return value;
  const computedStyle = getComputedStyle(element);
  return value.replace(/var\((--[\w-]+)\)/g, (match, name: string) => {
    const resolved = computedStyle.getPropertyValue(name).trim();
    return resolved || match;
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

/** 读取最近 ThemeProvider 作用域的明暗模式（画布/元素级 Provider 可能不同于 html） */
function readScopeMode(element: HTMLElement | null): ChartMode {
  const scope = element?.closest('[data-theme-scope]') as HTMLElement | null;
  const scopeMode = scope?.dataset.themeMode;
  if (scopeMode === 'light' || scopeMode === 'dark') return scopeMode;
  return typeof document !== 'undefined' && document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

/** 默认色板：从当前作用域的 token 读取，保持与设计体系一致 */
function resolvePalette(element: HTMLElement): string[] | undefined {
  const computedStyle = getComputedStyle(element);
  const colors = PALETTE_TOKENS.map((key) => computedStyle.getPropertyValue(key).trim()).filter(Boolean);
  return colors.length ? colors : undefined;
}

export function useECharts(getOption: () => EChartsOption) {
  const containerRef: Ref<HTMLDivElement | null> = ref(null);
  const isDark = useDark();
  const chartRef = shallowRef<ReturnType<typeof echarts.init> | null>(null);
  let rawOption: EChartsOption = {};
  let currentMode: ChartMode = 'light';
  let observer: MutationObserver | null = null;
  /** 容器脱离文档期间被推迟的渲染（见 renderChart 里的说明） */
  let renderPending = false;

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

  const createChart = (mode: ChartMode) => {
    if (!containerRef.value) return;
    chartRef.value?.dispose();
    chartRef.value = echarts.init(containerRef.value, mode);
    currentMode = mode;
    chartRef.value.setOption(buildOption(rawOption), true);
  };

  const renderChart = (nextOption: EChartsOption) => {
    if (!containerRef.value) return;
    rawOption = nextOption;
    /*
     * 被 KeepAlive 缓存时容器已脱离文档，此时 getComputedStyle 读不到 :root 上的 token，
     * `var(--primary-color)` 原样留在配置里，ECharts 解析不了就画成灰色。
     * 所以脱离文档期间只记下待画，等 onActivated 挂回文档后再画。
     */
    if (!containerRef.value.isConnected) {
      renderPending = true;
      return;
    }
    renderPending = false;
    const mode = readScopeMode(containerRef.value);
    if (!chartRef.value || mode !== currentMode) {
      createChart(mode);
      return;
    }
    chartRef.value.setOption(buildOption(rawOption), true);
  };

  // 主题作用域变化：Provider 会更新 data-theme-version / data-theme-mode，需要重新解析 token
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

  // 兜底：没有 ThemeProvider 时跟随 html.dark
  watch(isDark, () => {
    if (!containerRef.value) return;
    if (containerRef.value.closest('[data-theme-scope]')) return;
    renderChart(rawOption);
  });

  // option 变化
  watch(
    getOption,
    (nextOption) => {
      renderChart(nextOption);
    },
    { deep: true },
  );

  // 自适应尺寸；顺带兜底：脱离文档期间被推迟的渲染，等容器回到文档且有尺寸后补上
  useResizeObserver(containerRef, () => {
    const container = containerRef.value;
    if (!container) return;
    if (renderPending && container.isConnected) renderChart(rawOption);
    else chartRef.value?.resize?.();
  });

  onMounted(() => {
    renderChart(getOption());
    observeScope();
  });

  // KeepAlive 重新挂回文档：补画被推迟的那一次
  onActivated(() => {
    if (renderPending) renderChart(rawOption);
  });

  onUnmounted(() => {
    observer?.disconnect();
    observer = null;
    chartRef.value?.dispose();
  });

  return { containerRef, getChart: () => chartRef.value };
}
