import type { CSSProperties } from 'vue';

export interface PanelStyleSource {
  style?: CSSProperties;
  scopeStyle?: CSSProperties;
}

/**
 * 样式面板的表单真值 = 渲染真值 `config.style` + 面板编辑副本 `config.scopeStyle`。
 *
 * 只读 scopeStyle 时，「只有 style 的条目」（AI 生成、接口导入、后端下发的页面）
 * 在面板上一片空白，且第一次写回会把 style 整份覆盖成 scopeStyle + scopeCss，
 * 内边距 / 外边距这类只在 style 里的声明就丢了。
 */
export function resolvePanelStyle(config?: PanelStyleSource | null): CSSProperties {
  return { ...(config?.style || {}), ...(config?.scopeStyle || {}) };
}
