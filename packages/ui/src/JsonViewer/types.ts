export interface JsonViewerProps {
  /** 字符串会先按 JSON 解析，其余原样展示 */
  value?: any;
  expandDepth?: number;
  copyable?: boolean;
  sort?: boolean;
  boxed?: boolean;
  /** auto 跟随应用或系统暗色 */
  theme?: 'light' | 'dark' | 'auto';
  expanded?: boolean;
  /** 时间格式化函数（作用于 Date 类型的值） */
  timeformat?: (time: Date | number | string) => string;
  /** 预览模式：全部折叠为紧凑预览 */
  previewMode?: boolean;
  showArrayIndex?: boolean;
  showDoubleQuotes?: boolean;
  /** false 时同时不渲染全屏按钮与弹窗 */
  expandable?: boolean;
  title?: string;
  height?: string;
}

export interface JsonViewerAction {
  action: string;
  text: string;
  trigger: HTMLElement;
}

export interface JsonViewerValue {
  value: any;
  path: string;
  depth: number;
  el: HTMLElement;
}

export interface JsonViewerToggle {
  /** 鼠标事件（vue-json-pretty 未透出原始事件，恒为 undefined） */
  event?: MouseEvent;
  open: boolean;
}
