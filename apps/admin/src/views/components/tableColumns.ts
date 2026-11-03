import type { ITableColumn } from '@free-code/plugins/vxe-grid';
import type { FormSchemaItem } from '@free-code/ui';

/** 系统组件表格列 */
export const systemColumns: ITableColumn[] = [
  { field: 'type', title: '组件编码', width: 180, align: 'left' },
  { field: 'name', title: '显示名称', minWidth: 130, align: 'left', slots: { default: 'name' } },
  { field: 'groupName', title: '分组', width: 110, slots: { default: 'groupName' } },
  { field: 'sort', title: '排序', width: 70, align: 'center' },
  { field: 'childTypes', title: '子组件限制', minWidth: 180, align: 'left', slots: { default: 'childTypes' } },
  { field: 'resources', title: '远程资源', width: 100, align: 'center', slots: { default: 'resources' } },
  { field: 'override', title: '配置覆盖', width: 90, align: 'center', slots: { default: 'override' } },
  { field: 'disabled', title: '启用', width: 76, align: 'center', slots: { default: 'disabled' } },
  { field: 'createdAt', title: '创建时间', width: 155 },
  { field: 'updatedAt', title: '更新时间', width: 155 },
];

/** 自定义组件表格列 */
export const customColumns: ITableColumn[] = [
  { field: 'code', title: '组件编码', width: 130, align: 'left' },
  { field: 'name', title: '组件名称', minWidth: 140, align: 'left', slots: { default: 'name' } },
  { field: 'moduleId', title: '所属模块', width: 110, slots: { default: 'moduleId' } },
  { field: 'visibility', title: '可见性', width: 84, slots: { default: 'visibility' } },
  { field: 'status', title: '状态', width: 80, slots: { default: 'status' } },
  { field: 'version', title: '版本', width: 56, slots: { default: 'version' } },
  { field: 'description', title: '描述', minWidth: 180, align: 'left', slots: { default: 'description' } },
  {
    field: 'author',
    title: '作者',
    width: 84,
    formatter: ({ cellValue }: { cellValue?: string }) => cellValue || '—',
  },
  {
    field: 'createdAt',
    title: '创建时间',
    width: 155,
    formatter: ({ cellValue }: { cellValue?: string }) => cellValue || '—',
  },
  {
    field: 'updatedAt',
    title: '更新时间',
    width: 155,
    formatter: ({ cellValue }: { cellValue?: string }) => cellValue || '—',
  },
  { field: 'action', title: '操作', width: 236, fixed: 'right', slots: { default: 'action' } },
];

/** 自定义组件状态筛选项 */
export const customStatusOptions: FormSchemaItem['options'] = [
  { label: '启用', value: 'enabled' },
  { label: '停用', value: 'disabled' },
];
