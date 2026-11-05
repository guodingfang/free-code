import type { ModuleVariableType } from '@free-code/types';
import type { ITableColumn } from '@free-code/plugins/vxe-grid';
import { VARIABLE_TYPE_LABEL } from '@free-code/utils';

export const STATUS_LABEL: Record<string, string> = { enabled: '启用', disabled: '停用' };

export const STATUS_TAG: Record<string, 'success' | 'info'> = { enabled: 'success', disabled: 'info' };

export const VALUE_TYPE_LABEL = VARIABLE_TYPE_LABEL;

export const VALUE_TYPE_TAG: Record<ModuleVariableType, 'primary' | 'warning' | 'success' | 'info'> = {
  string: 'primary',
  number: 'warning',
  boolean: 'success',
  object: 'info',
};

export const VALUE_TYPE_OPTIONS = [
  { label: '字符串', value: 'string' },
  { label: '数字', value: 'number' },
  { label: '布尔', value: 'boolean' },
  { label: '对象', value: 'object' },
];

export const variableColumns: ITableColumn[] = [
  { field: 'name', title: '变量', minWidth: 200, align: 'left', slots: { default: 'name' } },
  { field: 'moduleIds', title: '所属模块', minWidth: 150, slots: { default: 'moduleIds' } },
  { field: 'valueType', title: '值类型', width: 90, slots: { default: 'valueType' } },
  { field: 'value', title: '默认值', minWidth: 160, align: 'left', slots: { default: 'value' } },
  { field: 'status', title: '状态', width: 90, slots: { default: 'status' } },
  { field: 'description', title: '描述', minWidth: 160, align: 'left', slots: { default: 'description' } },
  { field: 'updatedAt', title: '更新时间', width: 140, slots: { default: 'updatedAt' } },
  { field: 'action', title: '操作', width: 140, fixed: 'right', slots: { default: 'action' } },
];
