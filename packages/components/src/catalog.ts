/**
 * 组件清单：编辑器、AI 白名单、手册共用；只放纯数据，未注册类型由消费方按注册表过滤。
 */
export interface ComponentCatalogItem {
  type: string;
  name: string;
  /** 未实现或暂不开放的组件：编辑器展示但不可拖入 */
  disabled?: boolean;
}

export interface ComponentCatalogGroup {
  key: string;
  title: string;
  items: ComponentCatalogItem[];
}

export const componentCatalog: ComponentCatalogGroup[] = [
  {
    key: 'Scene',
    title: '场景组件',
    items: [
      { type: 'SearchForm', name: '搜索表单' },
      { type: 'TablePro', name: '业务表格' },
      { type: 'MatrixPro', name: '数据矩阵' },
      { type: 'ChartPro', name: '业务图表' },
      { type: 'PageContainer', name: '单页容器' },
      { type: 'TabPanelPage', name: '标签页窗格' },
      { type: 'CardPro', name: '业务卡片' },
      { type: 'DataCard', name: '数据卡片' },
    ],
  },
  {
    key: 'Functional',
    title: '功能组件',
    items: [
      { type: 'Tabs', name: '标签页' },
      { type: 'Button', name: '按钮' },
      { type: 'FileUpload', name: '文件上传' },
      { type: 'List', name: 'List组件' },
      { type: 'Descriptions', name: '描述列表' },
      { type: 'Empty', name: '空状态' },
      { type: 'Steps', name: '步骤条' },
      { type: 'Pagination', name: '分页' },
      { type: 'SideList', name: '侧边列表' },
      { type: 'AutoScroll', name: '自动滚动' },
      { type: 'FullscreenButton', name: '全屏按钮' },
      { type: 'StatValue', name: '指标数值' },
      { type: 'Calendar', name: '日历' },
    ],
  },
  {
    key: 'BasicComp',
    title: '基础组件',
    items: [
      { type: 'Image', name: '图片' },
      { type: 'Title', name: '标题' },
      { type: 'Text', name: '文本' },
      { type: 'Link', name: '超链接' },
      { type: 'Tag', name: '标签' },
    ],
  },
  {
    key: 'Layouts',
    title: '容器组件',
    items: [
      { type: 'Form', name: 'Form容器' },
      { type: 'Flex', name: 'Flex容器' },
      { type: 'Grid', name: 'Grid容器' },
      { type: 'Div', name: 'Div容器' },
      { type: 'Condition', name: '条件容器' },
    ],
  },
  {
    key: 'Form',
    title: '表单组件',
    items: [
      { type: 'Input', name: '文本框' },
      { type: 'InputNumber', name: '数字框' },
      { type: 'Select', name: '下拉框' },
      { type: 'DatePicker', name: '日期' },
      { type: 'DatePickerRange', name: '日期范围' },
      { type: 'Radio', name: '单选框' },
      { type: 'CheckBox', name: '多选框' },
      { type: 'Switch', name: '开关' },
      { type: 'TextArea', name: '多行文本框' },
      { type: 'TimePicker', name: '时间框' },
      { type: 'TimePickerRange', name: '时间范围框' },
      { type: 'Segmented', name: '分段选择器' },
      { type: 'Cascader', name: '级联选择' },
      { type: 'Slider', name: '滑动条' },
      { type: 'TreeSelect', name: '树形选择' },
      { type: 'Upload', name: '上传' },
    ],
  },
  {
    key: 'Charts',
    title: '图表组件',
    items: [
      { type: 'PieChart', name: '饼图' },
      { type: 'LineChart', name: '折线图' },
      { type: 'ColumnChart', name: '柱状图' },
      { type: 'BarChart', name: '条形图' },
      { type: 'TinyLine', name: '迷你折线图' },
      { type: 'TinyColumn', name: '迷你柱形图' },
      { type: 'Progress', name: '进度条' },
      { type: 'RingProgress', name: '进度环图' },
      { type: 'MapChart', name: '地图' },
    ],
  },
  {
    key: 'LayoutComp',
    title: '布局组件',
    items: [
      { type: 'Space', name: '间距' },
      { type: 'Divider', name: '分割线' },
      { type: 'Row', name: '行组件' },
      { type: 'Col', name: '列组件' },
    ],
  },
  {
    key: 'MicroApp',
    title: '微服务',
    items: [
      { type: 'IFrame', name: 'IFrame' },
      { type: 'QiankunApp', name: '乾坤子应用' },
    ],
  },
];
