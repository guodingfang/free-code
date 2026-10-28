import Box from '~icons/lucide/package';
import Brush from '~icons/lucide/palette';
import Coin from '~icons/lucide/coins';
import Collection from '~icons/lucide/book-open';
import Connection from '~icons/lucide/database';
import DataLine from '~icons/lucide/chart-line';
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

export const componentStatusLabel: Record<string, string> = {
  draft: '草稿',
  published: '已发布',
  offline: '已下线',
  deprecated: '已废弃',
};
export const componentVisibilityLabel: Record<string, string> = {
  platform: '平台内置',
  shared: '团队共享',
  module: '模块私有',
};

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

export const DICT_EMPTY_HINT = '暂无关联字典，请先在「字典管理」中创建并绑定本模块';
export const DATA_SOURCE_EMPTY_HINT = '暂无数据源，请先在「数据源管理」中创建';
export const VARIABLE_EMPTY_HINT = '暂无模块变量，请先在「变量管理」中创建';
export const COMPONENT_EMPTY_HINT = '暂无组合组件，请在编辑器中选中元素后「存为组合组件」';
