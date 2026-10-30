import type { CSSProperties } from 'vue';

/**
 * 样式面板是否给这个方向定了尺寸。
 * auto / 空值表示「跟着内容走」，这时候不该把内部控件撑开，否则默认尺寸会被改掉。
 */
export const hasFixedSize = (value: CSSProperties[keyof CSSProperties]): boolean => {
  if (value === undefined || value === null) return false;
  const text = String(value).trim();
  return text !== '' && text !== 'auto';
};

/**
 * 外层盒子被样式面板指定了宽 / 高时，内部控件要跟着撑满。
 *
 * 这些组件的根节点只是「盒子」，真正画出来的控件（按钮 / 标签 / 图片）在盒子里：
 * 只改盒子的话，面板里改宽高看起来完全没反应。盒子没定尺寸时返回空对象，
 * 控件保持内容尺寸、盒子继续收缩包裹。
 */
export const containerFillStyle = (style?: CSSProperties): CSSProperties => {
  const fill: CSSProperties = {};
  if (hasFixedSize(style?.width)) fill.width = '100%';
  if (hasFixedSize(style?.height)) fill.height = '100%';
  return fill;
};
