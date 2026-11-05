import type { DataSourceStatus } from '@free-code/types';
import type { ITableColumn } from '@free-code/plugins/vxe-grid';

export const STATUS_LABEL: Record<string, string> = { enabled: '启用', disabled: '停用' };

export const STATUS_TAG: Record<DataSourceStatus, 'success' | 'info'> = { enabled: 'success', disabled: 'info' };

export const SOURCE_TYPE_LABEL: Record<string, string> = {
  api: 'HTTP 接口',
  static: '静态数据',
  expression: '自定义表达式',
  database: 'SQL 数据库',
};

export const SOURCE_TYPE_TAG: Record<string, 'primary' | 'success' | 'warning' | 'info' | 'danger'> = {
  api: 'primary',
  static: 'info',
  expression: 'warning',
  database: 'success',
};

export const STATUS_OPTIONS = [
  { label: '启用', value: 'enabled' },
  { label: '停用', value: 'disabled' },
];

export const dataSourceColumns: ITableColumn[] = [
  { field: 'name', title: '数据源', minWidth: 200, align: 'left', slots: { default: 'name' } },
  { field: 'sourceType', title: '类型', width: 120, slots: { default: 'sourceType' } },
  { field: 'moduleIds', title: '所属模块', minWidth: 160, slots: { default: 'moduleIds' } },
  { field: 'status', title: '状态', width: 90, slots: { default: 'status' } },
  { field: 'description', title: '描述', minWidth: 200, align: 'left', slots: { default: 'description' } },
  { field: 'updatedAt', title: '更新时间', width: 140, slots: { default: 'updatedAt' } },
  { field: 'action', title: '操作', width: 140, fixed: 'right', slots: { default: 'action' } },
];
