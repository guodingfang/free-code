import type { ITableColumn } from '@free-code/plugins/vxe-grid';
import type { FormSchemaItem } from '@free-code/ui';

/** 系统组件表格列 */
export const systemColumns: ITableColumn[] = [
  { field: 'type', title: '组件编码', width: 150 },
  { field: 'name', title: '显示名称', width: 130 },
  { field: 'groupName', title: '分组', width: 110 },
  { field: 'sort', title: '排序', width: 70, align: 'center' },
  { field: 'childTypes', title: '子组件限制', width: 200, slots: { default: 'childTypes' } },
  { field: 'disabled', title: '启用', width: 80, align: 'center', slots: { default: 'disabled' } },
  { field: 'updatedAt', title: '更新时间', width: 175 },
];

/** 自定义组件表格列 */
export const customColumns: ITableColumn[] = [
  { field: 'code', title: '组件编码', width: 150 },
  { field: 'name', title: '组件名称', width: 150 },
  { field: 'moduleId', title: '所属模块', width: 150, slots: { default: 'moduleId' } },
  { field: 'visibility', title: '可见性', width: 100, slots: { default: 'visibility' } },
  { field: 'status', title: '状态', width: 90, slots: { default: 'status' } },
  { field: 'version', title: '版本', width: 70, align: 'center' },
  { field: 'updatedAt', title: '更新时间', width: 175 },
  { field: 'action', title: '操作', width: 220, fixed: 'right', slots: { default: 'action' } },
];

/** 自定义组件状态筛选项 */
export const customStatusOptions: FormSchemaItem['options'] = [
  { label: '草稿', value: 'draft' },
  { label: '已发布', value: 'published' },
  { label: '已下线', value: 'offline' },
  { label: '已废弃', value: 'deprecated' },
];
