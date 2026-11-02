/**
 * 组件类型 → Iconify Lucide 图标名（如 "lucide:search"）。
 *
 * 全平台共享的单一来源：编辑器左侧组件库（apps/editor/src/config/components.ts）与
 * flow 数据流总览（packages/flow）的组件小图标都从这里取。
 */
export const componentIconMap: Record<string, string> = {
  // 场景组件
  SearchForm: 'lucide:search',
  TablePro: 'lucide:table',
  ChartPro: 'lucide:chart-no-axes-combined',
  CardPro: 'lucide:square-activity',
  DataCard: 'lucide:id-card',
  PageContainer: 'lucide:layout',
  TabPanelPage: 'lucide:layout-panel-top',

  // 容器组件
  Form: 'lucide:align-left',
  Flex: 'lucide:columns-2',
  Grid: 'lucide:layout-grid',
  Div: 'lucide:square-dashed',

  // 表单组件
  Input: 'lucide:pencil-line',
  InputNumber: 'lucide:hash',
  Select: 'lucide:chevron-down',
  DatePicker: 'lucide:calendar',
  DatePickerRange: 'lucide:calendar-range',
  Radio: 'lucide:toggle-left',
  CheckBox: 'lucide:check-square',
  Switch: 'lucide:toggle-left',
  TextArea: 'lucide:align-left',
  TimePicker: 'lucide:clock',
  TimePickerRange: 'lucide:clock',
  Segmented: 'lucide:sliders-horizontal',
  Cascader: 'lucide:git-branch',
  Slider: 'lucide:grip-horizontal',
  TreeSelect: 'lucide:folder-tree',
  Upload: 'lucide:upload',

  // 布局组件
  Space: 'lucide:stretch-horizontal',
  Divider: 'lucide:minus',
  Row: 'lucide:rows-2',
  Col: 'lucide:columns-2',

  // 图表组件
  PieChart: 'lucide:chart-pie',
  LineChart: 'lucide:chart-line',
  ColumnChart: 'lucide:chart-column',
  BarChart: 'lucide:chart-bar',
  TinyLine: 'lucide:trending-up',
  TinyColumn: 'lucide:chart-column',
  Progress: 'lucide:loader',
  RingProgress: 'lucide:donut',

  // 功能组件
  Tabs: 'lucide:files',
  Button: 'lucide:rectangle-ellipsis',
  Modal: 'lucide:square-mouse-pointer',
  FileUpload: 'lucide:file-up',
  List: 'lucide:list',
  Descriptions: 'lucide:book-open-text',
  Empty: 'lucide:circle-off',
  Steps: 'lucide:footprints',
  Pagination: 'lucide:list-ordered',

  // 基础组件
  Image: 'lucide:image',
  Title: 'lucide:heading',
  Text: 'lucide:type',
  Link: 'lucide:link',
  Tag: 'lucide:tag',

  // 微服务
  IFrame: 'lucide:monitor',
  QiankunApp: 'lucide:boxes',

  // 页面结构节点
  Page: 'lucide:file',
  Tab: 'lucide:file-text',
};
