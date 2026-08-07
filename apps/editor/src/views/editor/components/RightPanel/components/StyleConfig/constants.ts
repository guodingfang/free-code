export const DISPLAY_OPTIONS = [
  { label: '默认', value: '' },
  { label: '块级', value: 'block' },
  { label: '行内', value: 'inline' },
  { label: '行内块', value: 'inline-block' },
  { label: '弹性', value: 'flex' },
  { label: '网格', value: 'grid' },
  { label: '隐藏', value: 'none' },
];

export const FLEX_DIRECTION_OPTIONS = [
  { label: '水平', value: 'row' },
  { label: '垂直', value: 'column' },
  { label: '反向水平', value: 'row-reverse' },
  { label: '反向垂直', value: 'column-reverse' },
];

export const FLEX_WRAP_OPTIONS = [
  { label: '不换行', value: 'nowrap' },
  { label: '换行', value: 'wrap' },
  { label: '反向换行', value: 'wrap-reverse' },
];

export const JUSTIFY_OPTIONS = [
  { label: '起点', value: 'flex-start' },
  { label: '终点', value: 'flex-end' },
  { label: '居中', value: 'center' },
  { label: '两端', value: 'space-between' },
  { label: '环绕', value: 'space-around' },
  { label: '均匀', value: 'space-evenly' },
];

export const ALIGN_OPTIONS = [
  { label: '起点', value: 'flex-start' },
  { label: '终点', value: 'flex-end' },
  { label: '居中', value: 'center' },
  { label: '拉伸', value: 'stretch' },
  { label: '基线', value: 'baseline' },
];

export const POSITION_OPTIONS = [
  { label: '默认', value: 'static' },
  { label: '相对', value: 'relative' },
  { label: '绝对', value: 'absolute' },
  { label: '固定', value: 'fixed' },
  { label: '粘性', value: 'sticky' },
];

export const OVERFLOW_OPTIONS = [
  { label: '可见', value: 'visible' },
  { label: '隐藏', value: 'hidden' },
  { label: '滚动', value: 'scroll' },
  { label: '自动', value: 'auto' },
];

export const BORDER_STYLE_OPTIONS = [
  { label: '无', value: 'none' },
  { label: '实线', value: 'solid' },
  { label: '虚线', value: 'dashed' },
  { label: '点线', value: 'dotted' },
];

// 主题 CSS 变量选项 — 来源于 packages/ui/src/Themes/varConfig.ts 中的 CoreTokens
// 值使用 `var(...)` 引用，运行时由浏览器根据 :root 上注入的 CSS 变量自动解析
export const BACKGROUND_COLOR_OPTIONS = [
  { label: '主背景色', value: 'var(--background-color)' },
  { label: '浅背景色', value: 'var(--background-color-subtle)' },
  { label: '深背景色', value: 'var(--background-color-emphasis)' },
  { label: '毛玻璃背景', value: 'var(--background-color-glass)' },
  { label: '自定义颜色', value: '__custom__' },
];

export const BORDER_COLOR_OPTIONS = [
  { label: '边框色', value: 'var(--border-color)' },
  { label: '自定义颜色', value: '__custom__' },
];
