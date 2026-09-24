import { mixColor } from '@free-code/utils';

// ============================================================
// Layer 1: 核心语义 Token
// 这是主题的"原子变量"，后端 API 只需返回这一层数据
// ============================================================

export interface CoreTokens {
  // 前景色（文字）
  '--foreground-color': string; // 默认文本色
  '--foreground-color-secondary': string; // 次要文本色
  '--foreground-color-emphasis': string; // 强调/标题文本色
  '--foreground-color-active': string; // 激活/高亮色（数值强调、标题、分割线）

  // 背景色
  '--background-color': string; // 主背景色
  '--background-color-subtle': string; // 浅背景（斑马纹/hover 态）
  '--background-color-emphasis': string; // 深背景（表头/卡片头）
  '--background-color-glass': string; // 毛玻璃背景
  '--background-color-white': string; // 卡片白底（浅色=纯白，深色=略亮的卡片面）

  // 遮罩
  '--overlay-color': string; // 弹层遮罩色（Dialog/Drawer/MessageBox 背板）

  // 品牌色
  '--primary-color': string; // 主题色
  '--primary-color-foreground': string; // 主题色上的文字色

  // 边框 & 圆角
  '--border-color': string; // 默认边框色
  '--border-radius': string; // 全局圆角
}

// ============================================================
// 浅色主题默认值（API fallback）
// ============================================================

export const lightTokens: CoreTokens = {
  '--foreground-color': '#333333',
  '--foreground-color-secondary': '#666666',
  '--foreground-color-emphasis': '#000000',
  '--foreground-color-active': '#3185dc',

  '--background-color': '#ffffff',
  '--background-color-subtle': '#f8f9fb',
  '--background-color-emphasis': '#f8f9fb',
  '--background-color-glass': 'rgba(224, 236, 246, 0.5)',
  '--background-color-white': '#ffffff',

  '--overlay-color': 'rgba(0, 0, 0, 0.5)',

  '--primary-color': '#3185dc',
  '--primary-color-foreground': '#ffffff',

  '--border-color': '#c1c1c1',
  '--border-radius': '5px',
};

// ============================================================
// 暗色主题默认值（API fallback）
// ============================================================

export const darkTokens: CoreTokens = {
  '--foreground-color': '#cccccc',
  '--foreground-color-secondary': '#999999',
  '--foreground-color-emphasis': '#ffffff',
  '--foreground-color-active': '#4a9eff',

  '--background-color': '#161e35',
  '--background-color-subtle': '#1a2540',
  '--background-color-emphasis': '#242b41',
  '--background-color-glass': 'rgba(22, 30, 53, 0.5)',
  '--background-color-white': '#1a2540',

  '--overlay-color': 'rgba(0, 0, 0, 0.5)',

  '--primary-color': '#4a9eff',
  '--primary-color-foreground': '#ffffff',

  '--border-color': '#444444',
  '--border-radius': '5px',
};

// ============================================================
// Layer 2: Element Plus 适配器
// 从核心 token 计算 EP 所需的全部 CSS 变量
// ============================================================

export type ThemeVars = Record<string, string>;

export function adaptElementPlus(tokens: CoreTokens): ThemeVars {
  const primary = tokens['--primary-color'];
  // 使用背景色作为 mixer：浅色模式 bg=#fff（等价于 getLightColor），深色模式 bg=暗色则产生暗色调变体
  // 与 Element Plus 暗色主题行为一致（dark/var.scss 行 70-74）
  const bgColor = tokens['--background-color'];
  const light3 = mixColor(primary, bgColor, 0.3);
  const light5 = mixColor(primary, bgColor, 0.5);
  const light7 = mixColor(primary, bgColor, 0.7);
  const light8 = mixColor(primary, bgColor, 0.8);
  const light9 = mixColor(primary, bgColor, 0.9);
  // 暗色模式下 dark-2 混合前景色（亮色）以变亮，浅色模式下混合黑色以变暗
  const dark2 = mixColor(primary, tokens['--foreground-color-emphasis'], 0.2);

  return {
    // 品牌色及其色阶（补全 light-3/5/7/8/9, dark-2，不再依赖 Themes.tsx 运行时注入）
    '--el-color-primary': primary,
    ...(light3 ? { '--el-color-primary-light-3': light3 } : {}),
    ...(light5 ? { '--el-color-primary-light-5': light5 } : {}),
    ...(light7 ? { '--el-color-primary-light-7': light7 } : {}),
    ...(light8 ? { '--el-color-primary-light-8': light8 } : {}),
    ...(light9 ? { '--el-color-primary-light-9': light9 } : {}),
    ...(dark2 ? { '--el-color-primary-dark-2': dark2 } : {}),

    // 文本
    '--el-text-color-primary': tokens['--foreground-color-emphasis'],
    '--el-text-color-regular': tokens['--foreground-color'],
    '--el-text-color-secondary': tokens['--foreground-color-secondary'],
    '--el-text-color-placeholder': tokens['--foreground-color-secondary'],

    // 背景
    '--el-bg-color': tokens['--background-color'],
    '--el-bg-color-page': tokens['--background-color'],
    '--el-bg-color-overlay': tokens['--background-color'],

    // 填充
    '--el-fill-color': tokens['--background-color-subtle'],
    '--el-fill-color-light': tokens['--background-color-subtle'],
    '--el-fill-color-lighter': tokens['--background-color'],
    '--el-fill-color-blank': tokens['--background-color'],

    // 边框
    '--el-border-color': tokens['--border-color'],
    '--el-border-color-light': tokens['--border-color'],
    '--el-border-color-lighter': tokens['--border-color'],
    '--el-border-color-extra-light': tokens['--border-color'],
    '--el-border-radius': tokens['--border-radius'],

    // 其他
    '--el-overlay-color-lighter': tokens['--overlay-color'],
  };
}

// ============================================================
// Layer 3: VXE Table 适配器
// ============================================================

export function adaptVxe(tokens: CoreTokens): ThemeVars {
  return {
    '--vxe-ui-font-color': tokens['--foreground-color-emphasis'],
    '--vxe-ui-font-primary-color': tokens['--primary-color'],
    '--vxe-ui-layout-background-color': tokens['--background-color'],
    '--vxe-ui-table-header-background-color': tokens['--background-color-emphasis'],
    '--vxe-ui-table-row-striped-background-color': tokens['--background-color'],
    '--vxe-ui-table-border-color': tokens['--border-color'],
    '--vxe-ui-loading-background-color': tokens['--background-color-glass'],
    '--vxe-ui-table-row-hover-background-color': tokens['--background-color-emphasis'],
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

// ============================================================
// 组合函数：核心 token → 完整 CSS 变量集
// API 集成时核心入口
// ============================================================

export function resolveTheme(tokens: CoreTokens): ThemeVars {
  return {
    ...tokens,
    ...adaptElementPlus(tokens),
    ...adaptVxe(tokens),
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
