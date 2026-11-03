import Box from '~icons/lucide/package';
import Brush from '~icons/lucide/palette';
import Coin from '~icons/lucide/coins';
import Collection from '~icons/lucide/book-open';
import Connection from '~icons/lucide/database';
import DataLine from '~icons/lucide/chart-line';
import FileText from '~icons/lucide/file-text';
import InfoFilled from '~icons/lucide/info';
import SetUp from '~icons/lucide/sliders-horizontal';
import type { ITableColumn } from '@free-code/plugins/vxe-grid';
import type { SectionDef } from './types';

/** 分区定义（数量由页面按已加载数据补上） */
export const SECTION_META: SectionDef[] = [
  {
    key: 'basic',
    label: '基本信息',
    icon: InfoFilled,
    description: '模块的基础信息，将展示在模块列表与选择器中。',
  },
  { key: 'env', label: '环境配置', icon: SetUp, description: '按环境配置接口前缀、请求头与超时。' },
  {
    key: 'interceptors',
    label: '请求拦截器',
    icon: Connection,
    description: '模块级 L1 请求拦截器，对该模块的 reference 数据源生效，不区分环境。',
  },
  {
    key: 'dicts',
    label: '关联字典',
    icon: Collection,
    description: '模块可使用的字典类型。',
  },
  {
    key: 'stylesets',
    label: '关联样式',
    icon: Brush,
    description: '按顺序叠加样式集，越靠后优先级越高；页面可在此基础上有选择地覆盖。',
  },
  {
    key: 'datasources',
    label: '数据源',
    icon: Coin,
    description: '模块级数据源，编辑器中的页面接口可直接引用。',
  },
  {
    key: 'variables',
    label: '变量',
    icon: DataLine,
    description: '模块级变量，可在页面表达式与事件中引用。',
  },
  {
    key: 'components',
    label: '组件',
    icon: Box,
    description: '模块私有的组合组件，仅在本模块的编辑器中可用。',
  },
  {
    key: 'pages',
    label: '页面',
    icon: FileText,
    description: '归属本模块的页面，可直接进入编辑器修改或打开预览。',
  },
];

export const modulePageColumns: ITableColumn[] = [
  { field: 'name', title: '页面名称', minWidth: 190, align: 'left' },
  { field: 'description', title: '描述', minWidth: 190, align: 'left', slots: { default: 'description' } },
  { field: 'status', title: '状态', width: 90, slots: { default: 'status' } },
  {
    field: 'version',
    title: '版本',
    width: 80,
    align: 'center',
    formatter: ({ cellValue }: { cellValue?: number }) => (cellValue ? `v${cellValue}` : '—'),
  },
  // PageMeta 没有环境字段，由 useModuleDetail 按页面查 /pages/versions 后回填
  { field: 'publishInfo', title: '发布信息', minWidth: 200, align: 'left', slots: { default: 'publishInfo' } },
  {
    field: 'author',
    title: '作者',
    width: 110,
    formatter: ({ cellValue }: { cellValue?: string }) => cellValue || '—',
  },
  { field: 'updatedAt', title: '更新时间', width: 175 },
  { field: 'action', title: '操作', width: 140, fixed: 'right', slots: { default: 'action' } },
];

export const dictColumns: ITableColumn[] = [
  { field: 'dictType', title: '字典类型', width: 180 },
  { field: 'dictTypeName', title: '字典名称', width: 180 },
  { field: 'items', title: '条目数', width: 90, slots: { default: 'items' } },
  { field: 'remark', title: '备注', minWidth: 160, align: 'left', slots: { default: 'remark' } },
  { field: 'updatedAt', title: '更新时间', width: 175 },
];

export const sourceTypeLabel: Record<string, string> = {
  api: 'HTTP 接口',
  static: '静态数据',
  expression: '自定义表达式',
  database: 'SQL 数据库',
};

export const dataSourceColumns: ITableColumn[] = [
  { field: 'code', title: '编码', width: 150 },
  { field: 'name', title: '名称', width: 160 },
  { field: 'sourceType', title: '类型', width: 130, slots: { default: 'sourceType' } },
  { field: 'status', title: '状态', width: 90, slots: { default: 'status' } },
  { field: 'description', title: '描述', minWidth: 180, align: 'left', slots: { default: 'description' } },
  { field: 'updatedAt', title: '更新时间', width: 175 },
];

export const componentColumns: ITableColumn[] = [
  { field: 'code', title: '编码', width: 150 },
  { field: 'name', title: '名称', width: 160 },
  { field: 'visibility', title: '可见性', width: 100, slots: { default: 'visibility' } },
  { field: 'status', title: '状态', width: 90, slots: { default: 'status' } },
  { field: 'version', title: '版本', width: 70, align: 'center' },
  { field: 'updatedAt', title: '更新时间', width: 175 },
];

export const variableValueTypeLabel: Record<string, string> = {
  string: '字符串',
  number: '数字',
  boolean: '布尔',
  object: '对象',
};
export const variableStatusLabel: Record<string, string> = { enabled: '启用', disabled: '停用' };

export const variableColumns: ITableColumn[] = [
  { field: 'code', title: '编码', width: 150 },
  { field: 'name', title: '名称', width: 160 },
  { field: 'valueType', title: '值类型', width: 100, slots: { default: 'valueType' } },
  { field: 'value', title: '默认值', minWidth: 160, align: 'left', slots: { default: 'value' } },
  { field: 'status', title: '状态', width: 90, slots: { default: 'status' } },
  { field: 'updatedAt', title: '更新时间', width: 175 },
];

export const PAGE_EMPTY_HINT = '暂无归属页面，请在「页面管理」中创建并关联本模块';
export const DICT_EMPTY_HINT = '暂无关联字典，请先在「字典管理」中创建并绑定本模块';
export const DATA_SOURCE_EMPTY_HINT = '暂无数据源，请先在「数据源管理」中创建';
export const VARIABLE_EMPTY_HINT = '暂无模块变量，请先在「变量管理」中创建';
export const COMPONENT_EMPTY_HINT = '暂无组合组件，请在编辑器中选中元素后「存为组合组件」';
