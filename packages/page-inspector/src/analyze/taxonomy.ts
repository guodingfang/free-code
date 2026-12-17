/**
 * 刻意不依赖 @free-code/components（会把 echarts / vxe-table 拖进包体）；
 * 未知类型不视为错误，只计入「业务 / 自定义组件」。
 */

/** 内置组件类型 → 中文名（与 apps/editor/src/config/components.ts 保持一致） */
export const COMPONENT_TYPE_LABELS: Record<string, string> = {
  // 场景组件
  SearchForm: '搜索表单',
  TablePro: '业务表格',
  MatrixPro: '数据矩阵',
  ChartPro: '业务图表',
  PageContainer: '单页容器',
  TabPanelPage: '标签页窗格',
  CardPro: '业务卡片',
  DataCard: '数据卡片',
  // 功能组件
  Tabs: '标签页',
  Tab: '标签页项',
  Button: '按钮',
  Modal: '弹框',
  FileUpload: '文件上传',
  List: '列表',
  AutoScroll: '自动滚动',
  FullscreenButton: '全屏按钮',
  StatValue: '指标数值',
  Calendar: '日历',
  Descriptions: '描述列表',
  Empty: '空状态',
  Steps: '步骤条',
  Pagination: '分页',
  // 基础组件
  Image: '图片',
  Title: '标题',
  Text: '文本',
  Link: '超链接',
  Tag: '标签',
  Card: '卡片',
  // 容器组件
  Page: '页面',
  Form: '表单容器',
  Flex: '弹性容器',
  Grid: '栅格容器',
  Div: '普通容器',
  Condition: '条件容器',
  // 表单组件
  Input: '文本框',
  InputNumber: '数字框',
  Select: '下拉框',
  DatePicker: '日期',
  DatePickerRange: '日期范围',
  Radio: '单选框',
  CheckBox: '多选框',
  Switch: '开关',
  TextArea: '多行文本框',
  TimePicker: '时间框',
  TimePickerRange: '时间范围框',
  Segmented: '分段选择器',
  Cascader: '级联选择',
  Slider: '滑动条',
  TreeSelect: '树形选择',
  Upload: '上传',
  // 图表组件
  PieChart: '饼图',
  LineChart: '折线图',
  ColumnChart: '柱状图',
  BarChart: '条形图',
  TinyLine: '迷你折线图',
  TinyColumn: '迷你柱形图',
  Progress: '进度条',
  RingProgress: '进度环图',
  MapChart: '地图',
  // 布局组件
  Space: '间距',
  Divider: '分割线',
  Row: '行组件',
  Col: '列组件',
  // 微服务
  IFrame: 'IFrame',
  QiankunApp: '乾坤子应用',
};

const createTypeSet = (types: string[]): ReadonlySet<string> => new Set(types);

/** 可以承载子组件的容器（含布局原语） */
export const CONTAINER_TYPES = createTypeSet([
  'Page',
  'Form',
  'Flex',
  'Grid',
  'Div',
  'Row',
  'Col',
  'Space',
  'Tabs',
  'Tab',
  'PageContainer',
  'TabPanelPage',
  'CardPro',
  'Card',
  'SearchForm',
]);

/** 「空容器」检查只针对有明确内容语义的容器；Row / Col / Space 允许暂时为空 */
export const CONTENT_CONTAINER_TYPES = createTypeSet([
  'Form',
  'Flex',
  'Grid',
  'Div',
  'Tabs',
  'Tab',
  'PageContainer',
  'TabPanelPage',
  'CardPro',
  'Card',
  'SearchForm',
]);

export const CHART_TYPES = createTypeSet([
  'PieChart',
  'LineChart',
  'ColumnChart',
  'BarChart',
  'TinyLine',
  'TinyColumn',
  'Progress',
  'RingProgress',
  'MapChart',
  'ChartPro',
]);

export const TABLE_TYPES = createTypeSet(['TablePro', 'EditTable', 'Table']);

export const FORM_ITEM_TYPES = createTypeSet([
  'Input',
  'InputNumber',
  'Select',
  'DatePicker',
  'DatePickerRange',
  'Radio',
  'CheckBox',
  'Switch',
  'TextArea',
  'TimePicker',
  'TimePickerRange',
  'Segmented',
  'Cascader',
  'Slider',
  'TreeSelect',
  'Upload',
]);

/**
 * 判定顺序：config.api 绑定 → props.data 有内容 → 表达式 / 属性绑定引用了接口或变量。
 */
export const DATA_BOUND_TYPES = createTypeSet([...CHART_TYPES, ...TABLE_TYPES, 'DataCard', 'Descriptions', 'List']);

/** 全部内置类型；不在这里的类型视为业务组件 / 自定义组件 */
export const KNOWN_COMPONENT_TYPES = createTypeSet(Object.keys(COMPONENT_TYPE_LABELS));

export function labelOfType(type: string | undefined | null): string {
  if (!type) return '未知组件';
  return COMPONENT_TYPE_LABELS[type] || type;
}
