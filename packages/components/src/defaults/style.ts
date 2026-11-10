import type { CSSProperties } from 'vue';

const SURFACE = 'var(--background-color)';

/**
 * 默认样式工厂：每次返回新对象，避免 Schema 之间共享可变引用。
 * 只用核心 token，运行时内联到组件根节点，发布后同样生效。
 */

/** 已有内部外观的组件只补表面色 */
export const surfaceStyle = (): CSSProperties => ({ backgroundColor: SURFACE });

/** 通用容器：Div / Flex / Grid / Form / TabPanelPage / Composite */
export const containerStyle = (): CSSProperties => ({
  boxSizing: 'border-box',
  padding: 'var(--spacing-lg)',
  borderRadius: 'var(--border-radius)',
  backgroundColor: SURFACE,
});

/** 卡片 / 面板底座 */
export const cardStyle = (): CSSProperties => ({
  boxSizing: 'border-box',
  padding: 'var(--spacing-xl)',
  borderRadius: 'var(--border-radius-lg)',
  backgroundColor: SURFACE,
});
