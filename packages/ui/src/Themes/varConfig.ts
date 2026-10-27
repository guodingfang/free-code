import { mixColor } from '@free-code/utils';
import { darkTokens, lightTokens, type CoreTokens } from './tokenCatalog';

export { darkTokens, lightTokens };
export type { CoreTokens } from './tokenCatalog';

/** CSS 变量集合：核心 token + 适配器派生变量 */
export type ThemeVars = Record<string, string>;

// ============================================================
// Layer 2: Element Plus 适配器
// ============================================================

/** 生成一组 Element Plus 色阶（light-3/5/7/8/9 + dark-2） */
function buildElementPlusColorScale(color: string, background: string, emphasis: string): ThemeVars {
  const light3 = mixColor(color, background, 0.3);
  const light5 = mixColor(color, background, 0.5);
  const light7 = mixColor(color, background, 0.7);
  const light8 = mixColor(color, background, 0.8);
  const light9 = mixColor(color, background, 0.9);
  // 暗色模式下 dark-2 混合前景色（亮色）以变亮，浅色模式下混合黑色以变暗
  const dark2 = mixColor(color, emphasis, 0.2);

  return {
    ...(light3 ? { 'light-3': light3 } : {}),
    ...(light5 ? { 'light-5': light5 } : {}),
    ...(light7 ? { 'light-7': light7 } : {}),
    ...(light8 ? { 'light-8': light8 } : {}),
    ...(light9 ? { 'light-9': light9 } : {}),
    ...(dark2 ? { 'dark-2': dark2 } : {}),
  };
}

export function adaptElementPlus(tokens: CoreTokens): ThemeVars {
  const primary = tokens['--primary-color'];
  const bgColor = tokens['--background-color'];
  const emphasis = tokens['--foreground-color-emphasis'];

  const mapScale = (name: string, color: string): ThemeVars =>
    Object.fromEntries(
      Object.entries(buildElementPlusColorScale(color, bgColor, emphasis)).map(([suffix, value]) => [
        `--el-color-${name}-${suffix}`,
        value,
      ]),
    );

  return {
    // 品牌色及其色阶
    '--el-color-primary': primary,
    ...mapScale('primary', primary),

    // 反馈色及其色阶
    '--el-color-success': tokens['--success-color'],
    ...mapScale('success', tokens['--success-color']),
    '--el-color-warning': tokens['--warning-color'],
    ...mapScale('warning', tokens['--warning-color']),
    '--el-color-danger': tokens['--danger-color'],
    ...mapScale('danger', tokens['--danger-color']),
    '--el-color-error': tokens['--danger-color'],
    ...mapScale('error', tokens['--danger-color']),
    '--el-color-info': tokens['--info-color'],
    ...mapScale('info', tokens['--info-color']),

    // 文本
    '--el-text-color-primary': tokens['--foreground-color-emphasis'],
    '--el-text-color-regular': tokens['--foreground-color'],
    '--el-text-color-secondary': tokens['--foreground-color-secondary'],
    '--el-text-color-placeholder': tokens['--foreground-color-secondary'],
    '--el-text-color-disabled': tokens['--foreground-color-disabled'],

    // 背景：bg-color 是「卡片/面板表面」，bg-color-page 是「页面画布」，比表面暗一档
    '--el-bg-color': tokens['--background-color'],
    '--el-bg-color-page': tokens['--background-color-emphasis'],
    '--el-bg-color-overlay': tokens['--background-color-white'],

    // 填充：fill 是「次级面」，lighter / blank 回到表面，dark / darker 是悬浮/选中（比次级面强一档）
    '--el-fill-color': tokens['--background-color-subtle'],
    '--el-fill-color-light': tokens['--background-color-subtle'],
    '--el-fill-color-lighter': tokens['--background-color'],
    '--el-fill-color-extra-light': tokens['--background-color'],
    '--el-fill-color-dark': tokens['--background-color-active'],
    '--el-fill-color-darker': tokens['--background-color-active'],
    '--el-fill-color-blank': tokens['--background-color'],

    // 边框
    '--el-border-color': tokens['--border-color'],
    '--el-border-color-light': tokens['--border-color-light'],
    '--el-border-color-lighter': tokens['--border-color-light'],
    '--el-border-color-extra-light': tokens['--border-color-light'],
    '--el-border-color-dark': tokens['--border-color-strong'],
    '--el-border-color-darker': tokens['--border-color-strong'],
    '--el-border-radius-base': tokens['--border-radius'],

    // 遮罩
    '--el-mask-color': tokens['--overlay-color'],
    '--el-mask-color-extra-light': tokens['--overlay-color'],
    '--el-overlay-color-lighter': tokens['--overlay-color'],

    // 字体
    '--el-font-family': tokens['--font-family-base'],
    '--el-font-size-base': tokens['--font-size-base'],

    // 圆角
    '--el-border-radius-small': tokens['--border-radius-sm'],
    '--el-border-radius-round': tokens['--border-radius-full'],
    '--el-border-radius-circle': tokens['--border-radius-full'],

    // 阴影
    '--el-box-shadow': tokens['--shadow-md'],
    '--el-box-shadow-light': tokens['--shadow-sm'],
    '--el-box-shadow-lighter': tokens['--shadow-sm'],
    '--el-box-shadow-dark': tokens['--shadow-lg'],

    // 动效
    '--el-transition-duration': tokens['--transition-duration-base'],
    '--el-transition-duration-fast': tokens['--transition-duration-fast'],
  };
}

// ============================================================
// Layer 3: VXE Table 适配器
// ============================================================

export function adaptVxe(tokens: CoreTokens): ThemeVars {
  return {
    '--vxe-ui-font-color': tokens['--foreground-color'],
    '--vxe-ui-font-lighten-color': tokens['--foreground-color-secondary'],
    '--vxe-ui-font-darken-color': tokens['--foreground-color-emphasis'],
    '--vxe-ui-font-disabled-color': tokens['--foreground-color-disabled'],
    '--vxe-ui-font-primary-color': tokens['--primary-color'],
    '--vxe-ui-font-primary-hover-color': tokens['--primary-color-hover'],
    '--vxe-ui-font-primary-tinge-color': tokens['--primary-color-disabled'],
    '--vxe-ui-layout-background-color': tokens['--background-color'],
    // 表头/表尾用「浅背景」而不是画布色：它在卡片表面上要略深一档，深色下则是略亮一档
    '--vxe-ui-table-header-background-color': tokens['--background-color-subtle'],
    '--vxe-ui-table-header-font-color': tokens['--foreground-color-emphasis'],
    '--vxe-ui-table-footer-background-color': tokens['--background-color-subtle'],
    '--vxe-ui-table-border-color': tokens['--border-color'],
    '--vxe-ui-table-row-hover-background-color': tokens['--background-color-hover'],
    '--vxe-ui-table-row-striped-background-color': tokens['--background-color-subtle'],
    '--vxe-ui-table-row-hover-striped-background-color': tokens['--background-color-hover'],
    '--vxe-ui-table-row-current-background-color': tokens['--background-color-active'],
    '--vxe-ui-table-row-hover-current-background-color': tokens['--background-color-active'],
    '--vxe-ui-table-row-checkbox-checked-background-color': tokens['--background-color-active'],
    // 加载遮罩取「表面色的 72%」而不是弹窗遮罩色 overlay：
    // overlay 是 50% 黑，压在表格上像整块灰幕；加载态只需要轻轻压住内容
    '--vxe-ui-loading-background-color': `color-mix(in srgb, ${tokens['--background-color']} 72%, transparent)`,
  };
}

// ============================================================
// Layer 4: 布局常量（不从 API 获取，前端静态定义）
// ============================================================

export const layoutVars: ThemeVars = {
  '--app-container-padding': '0px',
  '--app-tabs-header-height': '56px',
  '--app-aside-width': '220px',
  '--app-aside-collapsed-width': '64px',
};

export function resolveLayoutVars(): ThemeVars {
  return { ...layoutVars };
}

// ============================================================
// 组合函数：核心 token → 完整 CSS 变量集
// ============================================================

/** 核心 token + Element Plus + vxe，不含布局常量 */
export function resolveThemeTokens(tokens: CoreTokens): ThemeVars {
  return {
    ...tokens,
    ...adaptElementPlus(tokens),
    ...adaptVxe(tokens),
  };
}

/** 向后兼容：等价于 { ...resolveThemeTokens(tokens), ...layoutVars } */
export function resolveTheme(tokens: CoreTokens): ThemeVars {
  return {
    ...resolveThemeTokens(tokens),
    ...layoutVars,
  };
}

// ============================================================
// 向后兼容（deprecated — 建议直接使用 resolveTheme + tokens）
// ============================================================

/** @deprecated 使用 resolveTheme(lightTokens) 替代 */
export const lightVars: ThemeVars = resolveTheme(lightTokens);

/** @deprecated 使用 resolveTheme(darkTokens) 替代 */
export const darkVars: ThemeVars = resolveTheme(darkTokens);
