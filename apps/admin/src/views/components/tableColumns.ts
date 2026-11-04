import type { ITableColumn } from '@free-code/plugins/vxe-grid';
import type { FormSchemaItem } from '@free-code/ui';

/** 组件管理表格列（三类组件共用） */
export const componentColumns: ITableColumn[] = [
  { field: 'name', title: '组件名称', minWidth: 150, align: 'left', slots: { default: 'name' } },
  { field: 'code', title: '组件编码', width: 150, align: 'left' },
  { field: 'type', title: '类别', width: 96, slots: { default: 'type' } },
  { field: 'groupName', title: '分组', width: 110, slots: { default: 'groupName' } },
  { field: 'status', title: '状态', width: 84, slots: { default: 'status' } },
  { field: 'sort', title: '排序', width: 70, align: 'center' },
  { field: 'version', title: '版本', width: 90, slots: { default: 'version' } },
  {
    field: 'author',
    title: '作者',
    width: 96,
    formatter: ({ cellValue }: { cellValue?: string | null }) => cellValue || '—',
  },
  { field: 'childTypes', title: '子组件限制', minWidth: 170, align: 'left', slots: { default: 'childTypes' } },
  { field: 'updatedAt', title: '更新时间', width: 155 },
  { field: 'action', title: '操作', width: 200, fixed: 'right', slots: { default: 'action' } },
];

/** 组件状态筛选项（后端 status 支持 0/1/2/3，也兼容字符串枚举） */
export const componentStatusOptions: FormSchemaItem['options'] = [
  { label: '启用', value: 1 },
  { label: '停用', value: 0 },
  { label: '下线', value: 2 },
  { label: '废弃', value: 3 },
];
