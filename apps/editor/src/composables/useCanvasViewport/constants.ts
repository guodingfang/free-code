/** 缩放上下限：低于 25% 组件无法辨认，高于 200% 画布只剩像素 */
export const MIN_CANVAS_ZOOM = 0.25;
export const MAX_CANVAS_ZOOM = 2;

/** 按钮 / 快捷键每次缩放的步长 */
export const CANVAS_ZOOM_STEP = 0.1;
/** 滚轮缩放灵敏度：deltaY 每 100 约等于 ×1.16，接近设计工具的手感 */
export const WHEEL_ZOOM_SENSITIVITY = 0.0015;
/** 平移后画布至少要留在视口里的像素，避免拖丢之后找不回来 */
export const CANVAS_KEEP_VISIBLE = 96;
/** 画布比视口小时四周留出的空隙；比视口大时顶边留出的空隙 */
export const CANVAS_EDGE_GAP = 24;
/** 按下后位移超过它才算拖动：低于阈值的仍是点击，不能抢走选中 */
export const PAN_DRAG_THRESHOLD = 3;

/**
 * 命中这些节点的指针手势归组件自己（按钮、表单控件、可编辑区、
 * 以及显式声明 data-no-canvas-pan 的浮层），不用来平移画布。
 *
 * Monaco 用 EditContext 收键盘输入，焦点落的是它自己创建的 div.native-edit-context
 * （role="textbox"，既不是 textarea 也不是 contenteditable）。漏掉它的话，
 * 空格会被当成「按住空格拖画布」而 preventDefault，编辑器里就打不出空格。
 */
export const INTERACTIVE_SELECTOR =
  'button, a, input, textarea, select, [contenteditable="true"], [role="textbox"], .monaco-editor, [role="button"], [data-no-canvas-pan]';
