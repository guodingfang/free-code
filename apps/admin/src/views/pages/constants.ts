import type { ITableColumn } from '@free-code/plugins/vxe-grid';

export const STATUS_LABEL: Record<string, string> = { draft: '草稿', published: '已发布', offline: '已下线' };

export const STATUS_TAG: Record<string, string> = { draft: 'info', published: 'success', offline: 'warning' };

export const STATUS_OPTIONS = [
  { label: '草稿', value: 'draft' },
  { label: '已发布', value: 'published' },
  { label: '已下线', value: 'offline' },
];

export const pageColumns: ITableColumn[] = [
  { field: 'name', title: '页面名称', minWidth: 180, align: 'left' },
  // 归属模块名称由后端随列表行一并返回（moduleName），直接按列渲染，不用再查模块表
  {
    field: 'moduleName',
    title: '归属模块',
    width: 130,
    formatter: ({ cellValue }: { cellValue?: string | null }) => cellValue || '—',
  },
  { field: 'status', title: '状态', width: 100, slots: { default: 'status' } },
  { field: 'version', title: '版本', width: 80 },
  { field: 'author', title: '作者', width: 110 },
  { field: 'updatedAt', title: '更新时间', width: 175 },
  { field: 'action', title: '操作', width: 400, fixed: 'right', slots: { default: 'action' } },
];
