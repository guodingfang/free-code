export interface JsonViewerProps {
  /** 要展示的数据（对象 / 数组 / JSON 字符串，字符串会先解析） */
  value?: any;
  /** 默认展开深度，默认 1（仅根节点展开） */
  expandDepth?: number;
  /** 是否可复制节点，默认 true */
  copyable?: boolean;
  /** 是否按 key 排序展示，默认 false */
  sort?: boolean;
  /** 是否显示边框容器，默认 true */
  boxed?: boolean;
  /** 主题：light / dark / auto（auto 跟随应用或系统暗色），默认 auto */
  theme?: 'light' | 'dark' | 'auto';
  /** 是否全部展开，默认 false */
  expanded?: boolean;
  /** 时间格式化函数（作用于 Date 类型的值） */
  timeformat?: (time: Date | number | string) => string;
  /** 预览模式：全部折叠为紧凑预览，默认 false */
  previewMode?: boolean;
  /** 数组项显示索引下标，默认 false */
  showArrayIndex?: boolean;
  /** 是否显示 key 的双引号，默认 true */
  showDoubleQuotes?: boolean;
  /** 是否显示右下角「全屏」悬浮按钮，默认 true（false 时不渲染按钮与弹窗） */
  expandable?: boolean;
  /** 全屏弹窗标题，默认「查看数据」 */
  title?: string;
  /** 容器高度，默认 100%（跟随父容器） */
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
  /** 当前展开状态 */
  open: boolean;
}
