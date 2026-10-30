/**
 * 由页面主题 token 现算 ECharts 主题：画布/渲染器里同一张图表，切换样式集、切换亮暗后
 * 坐标轴 / 图例 / tooltip / dataZoom 都会跟着变；JSON 主题只在没有 ThemeProvider 作用域时兜底。
 */

export type ChartMode = 'light' | 'dark';

/**
 * 分类色板（固定顺序，亮暗各一套，同一批色相的暗面取值）。
 * 两个约束来自实际使用：数据项常常几十个，色板太短会循环出重复的灰白；
 * 而主题里能当系列色的语义 token 只有 primary / success / warning / danger / info，
 * 再往下只有 --foreground-* 灰阶文字色——旧实现直接拿它们当色板，数据一多就出现灰白项。
 * 这两组值在各自表面上通过了色相分离（相邻对 CVD ΔE ≥ 8）与对比度校验。
 */
const CATEGORICAL_COLORS: Record<ChartMode, string[]> = {
  light: ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948'],
  dark: ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181', '#008300', '#9085e9', '#e66767'],
};

const HANDLE_ICON = 'path://M4.19,6V0H3.14V6H0V18H3.14v6H4.19V18H7.33V6Zm1.92,7.94H1.22v-1H6.11Zm0-2.84H1.22v-1H6.11Z';

interface ThemeColors {
  text: string;
  textSecondary: string;
  textDisabled: string;
  border: string;
  surface: string;
  shadow: string;
  primary: string;
}

const FALLBACK_COLORS: Record<ChartMode, ThemeColors> = {
  light: {
    text: '#3f3f46',
    textSecondary: '#71717a',
    textDisabled: '#a1a1aa',
    border: '#e4e4e7',
    surface: '#ffffff',
    shadow: '0 4px 12px rgba(0,0,0,.08)',
    primary: '#3185dc',
  },
  dark: {
    text: '#d4d4d8',
    textSecondary: '#a1a1aa',
    textDisabled: '#71717a',
    border: '#333338',
    surface: '#18181b',
    shadow: '0 4px 12px rgba(0,0,0,.45)',
    primary: '#3b82f6',
  },
};

/** 读取最近 ThemeProvider 作用域的明暗模式（画布/元素级 Provider 可能不同于 html） */
export function readScopeMode(element: HTMLElement | null): ChartMode {
  const scope = element?.closest('[data-theme-scope]') as HTMLElement | null;
  const scopeMode = scope?.dataset.themeMode;
  if (scopeMode === 'light' || scopeMode === 'dark') return scopeMode;
  return typeof document !== 'undefined' && document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

/** 系列色板：品牌主色排第一（图表跟随页面主色），其后是预设色相；主色与预设重复时只保留一次 */
export function resolvePalette(element: HTMLElement): string[] {
  const computedStyle = getComputedStyle(element);
  const primary = computedStyle.getPropertyValue('--primary-color').trim();
  const seen = new Set<string>();
  const colors: string[] = [];
  [primary, ...CATEGORICAL_COLORS[readScopeMode(element)]].forEach((color) => {
    const key = color.toLowerCase();
    if (!color || seen.has(key)) return;
    seen.add(key);
    colors.push(color);
  });
  return colors;
}

/** canvas 不认 color-mix，需要半透明时自己拼 rgba */
function withAlpha(color: string, alpha: number): string {
  const hex = color.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) {
    const value = hex[1].length === 3 ? hex[1].replace(/./g, (char) => char + char) : hex[1];
    const red = parseInt(value.slice(0, 2), 16);
    const green = parseInt(value.slice(2, 4), 16);
    const blue = parseInt(value.slice(4, 6), 16);
    return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
  }
  const rgb = color.trim().match(/^rgba?\(([^)]+)\)$/i);
  if (rgb) {
    const [red, green, blue] = rgb[1].split(',').map((part) => part.trim());
    return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
  }
  return color;
}

export function buildTokenTheme(element: HTMLElement): Record<string, unknown> {
  const mode = readScopeMode(element);
  const fallback = FALLBACK_COLORS[mode];
  const computedStyle = getComputedStyle(element);
  const read = (name: string, defaultValue: string) => computedStyle.getPropertyValue(name).trim() || defaultValue;

  const text = read('--foreground-color', fallback.text);
  const textSecondary = read('--foreground-color-secondary', fallback.textSecondary);
  const textDisabled = read('--foreground-color-disabled', fallback.textDisabled);
  const border = read('--border-color', fallback.border);
  const surface = read('--background-color', fallback.surface);
  const shadow = read('--shadow-md', fallback.shadow);
  const primary = read('--primary-color', fallback.primary);
  const palette = resolvePalette(element);

  const axis = (axisLineVisible: boolean) => ({
    axisLine: { show: axisLineVisible, lineStyle: { color: border } },
    axisTick: { show: false, lineStyle: { color: border } },
    axisLabel: { show: true, color: textSecondary },
    splitLine: { show: true, lineStyle: { type: 'dashed', color: border } },
    nameTextStyle: { color: textSecondary },
  });

  return {
    ...(palette ? { color: palette } : {}),
    backgroundColor: 'transparent',
    textStyle: { color: textSecondary },
    title: {
      textStyle: { color: primary, fontSize: 16, fontWeight: 'bold' },
      subtextStyle: { color: primary },
    },
    legend: {
      itemWidth: 16,
      itemHeight: 6,
      textStyle: { color: textSecondary },
      inactiveColor: textDisabled,
    },
    tooltip: {
      backgroundColor: surface,
      borderColor: border,
      borderWidth: 1,
      textStyle: { fontSize: 12, color: text },
      axisPointer: {
        lineStyle: { color: border, width: 1 },
        crossStyle: { color: border, width: 1 },
      },
      extraCssText: `box-shadow: ${shadow};`,
    },
    categoryAxis: axis(true),
    valueAxis: { ...axis(false), nameGap: 10 },
    timeAxis: axis(true),
    logAxis: axis(true),
    dataZoom: {
      height: 20,
      type: 'slider',
      backgroundColor: withAlpha(primary, 0.1),
      borderColor: withAlpha(primary, 0.2),
      dataBackground: {
        lineStyle: { color: 'transparent' },
        areaStyle: { color: primary },
      },
      selectedDataBackground: {
        lineStyle: { color: 'transparent' },
        areaStyle: { color: primary },
      },
      fillerColor: withAlpha(primary, 0.2),
      handleIcon: HANDLE_ICON,
      handleSize: '100%',
      handleStyle: { color: primary, borderColor: 'transparent' },
      brushSelect: false,
      emphasis: { handleStyle: { borderColor: 'transparent' } },
      textStyle: { color: textSecondary },
    },
    // markPoint 落在系列色底上，白字是唯一稳妥的对比色，不跟主题走
    markPoint: {
      label: { color: '#ffffff' },
      emphasis: { label: { color: '#ffffff' } },
    },
  };
}
