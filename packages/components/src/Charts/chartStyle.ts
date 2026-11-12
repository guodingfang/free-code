import type { CSSProperties } from 'vue';

/**
 * 图表根节点必须有确定高度：内层是 height:100%，父级无高度时解析为 0，ECharts 画不出内容。
 * 只在配置未给 height 时补缺省值，显式 `height: '100%'` 等容器布局不受影响。
 */
export function resolveChartRootStyle(style: CSSProperties | undefined, fallbackHeight: string): CSSProperties {
  return { ...(style || {}), height: style?.height || fallbackHeight };
}
