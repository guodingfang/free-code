import BookOpen from '~icons/lucide/book-open';
import History from '~icons/lucide/history';
import InfoFilled from '~icons/lucide/info';
import Layers from '~icons/lucide/layers';
import Palette from '~icons/lucide/palette';
import Plug from '~icons/lucide/plug';
import Route from '~icons/lucide/route';
import Variable from '~icons/lucide/variable';
import type { ITableColumn } from '@free-code/plugins/vxe-grid';
import type { AclPermissionOption } from '@/components/AclDialog';
import type { PageSectionDef } from './types';

/** 页面 ACL 可授予的四档权限，与 /pages/acl/grant 的 permission 取值一一对应 */
export const PAGE_ACL_OPTIONS: AclPermissionOption[] = [
  { value: 'view', label: '查看', tag: 'info' },
  { value: 'edit', label: '编辑', tag: 'primary' },
  { value: 'publish', label: '发布', tag: 'success' },
  { value: 'delete', label: '删除', tag: 'danger' },
];

/** 分区定义（数量由页面按已加载数据补上） */
export const SECTION_META: PageSectionDef[] = [
  {
    key: 'basic',
    label: '基本信息',
    icon: InfoFilled,
    description: '页面的描述、归属模块与运行元信息；名称与描述请在编辑器中修改。',
  },
  {
    key: 'interceptors',
    label: '请求拦截器',
    icon: Route,
    description: '页面级 L2 拦截器，对本页全部 api 型数据源生效，所有环境共用一套。',
  },
  {
    key: 'apis',
    label: '接口',
    icon: Plug,
    description: '页面接口定义，运行时由数据引擎自动加载或由事件动作触发。',
  },
  {
    key: 'variables',
    label: '变量',
    icon: Variable,
    description: '页面变量与默认值，可在表达式、结构脚本与事件动作中引用。',
  },
  {
    key: 'dicts',
    label: '字典',
    icon: BookOpen,
    description: '页面引用的字典；内嵌条目随页面保存，引用条目运行时从来源模块拉取。',
  },
  {
    key: 'stylesets',
    label: '样式集',
    icon: Palette,
    description: '页面级样式集；未设置时跟随归属模块。',
  },
  {
    key: 'structure',
    label: '页面结构',
    icon: Layers,
    description: '页面组件树概览（只读），结构改动请进入编辑器。',
  },
  {
    key: 'versions',
    label: '版本记录',
    icon: History,
    description: '版本快照与各环境的部署指针；回滚会覆盖当前工作副本并置为草稿。',
  },
];

export const API_SOURCE_TYPE_LABEL: Record<string, string> = {
  api: 'HTTP 接口',
  database: 'SQL 数据库',
  static: '静态数据',
  expression: '自定义表达式',
};

export const API_METHOD_TAG: Record<string, string> = {
  GET: 'primary',
  POST: 'success',
  PUT: 'warning',
  DELETE: 'danger',
};

export const VARIABLE_TYPE_LABEL: Record<string, string> = {
  string: '字符串',
  number: '数字',
  boolean: '布尔',
  object: '对象',
  array: '数组',
};

export const STYLE_SET_STATUS_LABEL: Record<string, string> = {
  enabled: '启用',
  disabled: '停用',
  missing: '已失效',
};

export const versionColumns: ITableColumn[] = [
  { field: 'version', title: '版本', width: 90, slots: { default: 'version' } },
  { field: 'envs', title: '部署环境', minWidth: 160, align: 'left', slots: { default: 'envs' } },
  {
    field: 'remark',
    title: '说明',
    minWidth: 180,
    align: 'left',
    formatter: ({ cellValue }: { cellValue?: string }) => cellValue || '—',
  },
  {
    field: 'operator',
    title: '操作人',
    width: 120,
    formatter: ({ cellValue }: { cellValue?: string }) => cellValue || '—',
  },
  { field: 'createdAt', title: '发布时间', width: 175 },
  { field: 'action', title: '操作', width: 120, fixed: 'right', slots: { default: 'action' } },
];

export const apiColumns: ITableColumn[] = [
  { field: 'name', title: '接口名称', minWidth: 170, align: 'left' },
  { field: 'sourceType', title: '类型', width: 110, slots: { default: 'sourceType' } },
  { field: 'method', title: '方法', width: 90, slots: { default: 'method' } },
  { field: 'url', title: '地址', minWidth: 240, align: 'left', slots: { default: 'url' } },
  { field: 'autoLoad', title: '自动加载', width: 100, slots: { default: 'autoLoad' } },
  {
    field: 'description',
    title: '说明',
    minWidth: 160,
    align: 'left',
    formatter: ({ cellValue }: { cellValue?: string }) => cellValue || '—',
  },
];

export const variableColumns: ITableColumn[] = [
  { field: 'name', title: '变量名', minWidth: 170, align: 'left' },
  { field: 'type', title: '类型', width: 100, slots: { default: 'type' } },
  { field: 'defaultValue', title: '默认值', minWidth: 180, align: 'left', slots: { default: 'defaultValue' } },
  { field: 'origin', title: '来源', width: 110, slots: { default: 'origin' } },
  {
    field: 'description',
    title: '说明',
    minWidth: 160,
    align: 'left',
    formatter: ({ cellValue }: { cellValue?: string }) => cellValue || '—',
  },
];

export const dictColumns: ITableColumn[] = [
  { field: 'dictType', title: '字典类型', minWidth: 180, align: 'left' },
  {
    field: 'dictTypeName',
    title: '字典名称',
    width: 170,
    formatter: ({ cellValue }: { cellValue?: string }) => cellValue || '—',
  },
  { field: 'itemCount', title: '条目数', width: 90 },
  { field: 'origin', title: '来源', width: 110, slots: { default: 'origin' } },
  {
    field: 'description',
    title: '说明',
    minWidth: 160,
    align: 'left',
    formatter: ({ cellValue }: { cellValue?: string }) => cellValue || '—',
  },
];

export const styleSetColumns: ITableColumn[] = [
  { field: 'order', title: '顺序', width: 80, align: 'center' },
  { field: 'name', title: '样式集', minWidth: 180, align: 'left' },
  {
    field: 'code',
    title: '编码',
    width: 160,
    formatter: ({ cellValue }: { cellValue?: string }) => cellValue || '—',
  },
  { field: 'status', title: '状态', width: 90, slots: { default: 'status' } },
  {
    field: 'description',
    title: '说明',
    minWidth: 160,
    align: 'left',
    formatter: ({ cellValue }: { cellValue?: string }) => cellValue || '—',
  },
];

export const structureColumns: ITableColumn[] = [
  { field: 'name', title: '组件', minWidth: 260, align: 'left', slots: { default: 'name' } },
  { field: 'type', title: '类型', width: 180 },
  { field: 'childCount', title: '子组件', width: 90, align: 'center' },
  { field: 'id', title: '元素 ID', width: 200 },
];

export const VERSION_EMPTY_HINT = '暂无版本记录，发布页面后会生成第一个版本';
export const API_EMPTY_HINT = '暂无页面接口，请在编辑器的「页面接口」中配置';
export const VARIABLE_EMPTY_HINT = '暂无页面变量，请在编辑器的「页面变量」中配置';
export const DICT_EMPTY_HINT = '暂无页面字典，请在编辑器的「页面字典」中配置';
export const STYLE_SET_FOLLOW_MODULE_HINT = '页面未设置样式集，当前跟随归属模块';
export const STYLE_SET_NONE_HINT = '页面显式不使用样式集';
export const STRUCTURE_EMPTY_HINT = '页面还没有组件，请在编辑器中拖入组件';
