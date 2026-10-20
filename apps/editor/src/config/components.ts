/**
 * 组件配置列表
 */
import { componentIconMap } from './iconMap';

const getIcon = (type: string) => componentIconMap[type] ?? '';

export interface SysComItem {
  type: string;
  title: string;
  data: Array<{
    icon: string;
    name: string;
    type: string;
  }>;
}
const components = [
  {
    type: 'Scene',
    title: '场景组件',
    data: [
      { icon: getIcon('SearchForm'), name: '搜索表单', type: 'SearchForm' },
      { icon: getIcon('TablePro'), name: '业务表格', type: 'TablePro' },
      { icon: getIcon('ChartPro'), name: '业务图表', type: 'ChartPro' },
      { icon: getIcon('PageContainer'), name: '单页容器', type: 'PageContainer' },
      { icon: getIcon('TabPanelPage'), name: '标签页窗格', type: 'TabPanelPage' },
      { icon: getIcon('CardPro'), name: '业务卡片', type: 'CardPro' },
      { icon: getIcon('DataCard'), name: '数据卡片', type: 'DataCard' },
    ],
  },
  {
    type: 'Functional',
    title: '功能组件',
    data: [
      { icon: getIcon('Tabs'), name: '标签页', type: 'Tabs' },
      { icon: getIcon('Button'), name: '按钮', type: 'Button' },
      { icon: getIcon('Modal'), name: '弹框', type: 'Modal', disabled: true },
      { icon: getIcon('FileUpload'), name: '文件上传', type: 'FileUpload', disabled: true },
      { icon: getIcon('List'), name: 'List组件', type: 'List', disabled: true },
      { icon: getIcon('Descriptions'), name: '描述列表', type: 'Descriptions', disabled: true },
      { icon: getIcon('Empty'), name: '空状态', type: 'Empty', disabled: true },
      { icon: getIcon('Steps'), name: '步骤条', type: 'Steps', disabled: true },
      { icon: getIcon('Pagination'), name: '分页', type: 'Pagination' },
    ],
  },
  {
    type: 'BasicComp',
    title: '基础组件',
    data: [
      { icon: getIcon('Image'), name: '图片', type: 'Image' },
      { icon: getIcon('Title'), name: '标题', type: 'Title' },
      { icon: getIcon('Text'), name: '文本', type: 'Text' },
      { icon: getIcon('Link'), name: '超链接', type: 'Link' },
      { icon: getIcon('Tag'), name: '标签', type: 'Tag' },
    ],
  },
  {
    type: 'Layouts',
    title: '容器组件',
    data: [
      { icon: getIcon('Form'), name: 'Form容器', type: 'Form' },
      { icon: getIcon('Flex'), name: 'Flex容器', type: 'Flex' },
      { icon: getIcon('Grid'), name: 'Grid容器', type: 'Grid' },
      { icon: getIcon('Div'), name: 'Div容器', type: 'Div' },
    ],
  },
  {
    type: 'Form',
    title: '表单组件',
    data: [
      { icon: getIcon('Input'), name: '文本框', type: 'Input' },
      { icon: getIcon('InputNumber'), name: '数字框', type: 'InputNumber' },
      { icon: getIcon('Select'), name: '下拉框', type: 'Select' },
      { icon: getIcon('DatePicker'), name: '日期', type: 'DatePicker' },
      { icon: getIcon('DatePickerRange'), name: '日期范围', type: 'DatePickerRange' },
      { icon: getIcon('Radio'), name: '单选框', type: 'Radio' },
      { icon: getIcon('CheckBox'), name: '多选框', type: 'CheckBox' },
      { icon: getIcon('Switch'), name: '开关', type: 'Switch' },
      { icon: getIcon('TextArea'), name: '多行文本框', type: 'TextArea' },
      { icon: getIcon('TimePicker'), name: '时间框', type: 'TimePicker' },
      { icon: getIcon('TimePickerRange'), name: '时间范围框', type: 'TimePickerRange' },
      { icon: getIcon('Segmented'), name: '分段选择器', type: 'Segmented' },
      { icon: getIcon('Cascader'), name: '级联选择', type: 'Cascader' },
      { icon: getIcon('Slider'), name: '滑动条', type: 'Slider' },
      { icon: getIcon('TreeSelect'), name: '树形选择', type: 'TreeSelect' },
      { icon: getIcon('Upload'), name: '上传', type: 'Upload' },
    ],
  },
  {
    type: 'Charts',
    title: '图表组件',
    data: [
      { icon: getIcon('PieChart'), name: '饼图', type: 'PieChart' },
      { icon: getIcon('LineChart'), name: '折线图', type: 'LineChart' },
      { icon: getIcon('ColumnChart'), name: '柱状图', type: 'ColumnChart' },
      { icon: getIcon('BarChart'), name: '条形图', type: 'BarChart' },
      { icon: getIcon('TinyLine'), name: '迷你折线图', type: 'TinyLine' },
      { icon: getIcon('TinyColumn'), name: '迷你柱形图', type: 'TinyColumn' },
      { icon: getIcon('Progress'), name: '进度条', type: 'Progress' },
      { icon: getIcon('RingProgress'), name: '进度环图', type: 'RingProgress' },
    ],
  },
  {
    type: 'LayoutComp',
    title: '布局组件',
    data: [
      { icon: getIcon('Space'), name: '间距', type: 'Space' },
      { icon: getIcon('Divider'), name: '分割线', type: 'Divider' },
      { icon: getIcon('Row'), name: '行组件', type: 'Row' },
      { icon: getIcon('Col'), name: '列组件', type: 'Col' },
    ],
  },
  {
    type: 'MicroApp',
    title: '微服务',
    data: [{ icon: getIcon('IFrame'), name: 'IFrame', type: 'IFrame', disabled: true }],
  },
];

export default components;
