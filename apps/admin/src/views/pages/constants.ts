import type { ITableColumn } from '@free-code/plugins/vxe-grid';
import type { PageEnv } from '@free-code/types';

export const STATUS_LABEL: Record<string, string> = { draft: '草稿', published: '已发布', offline: '已下线' };

export const STATUS_TAG: Record<string, string> = { draft: 'info', published: 'success', offline: 'warning' };

/** 部署环境徽标配色：生产用 success，测试用 warning，预发用 primary */
export const PAGE_ENV_TAG: Record<PageEnv, string> = { test: 'warning', pre: 'primary', prod: 'success' };

export const STATUS_OPTIONS = [
  { label: '草稿', value: 'draft' },
  { label: '已发布', value: 'published' },
  { label: '已下线', value: 'offline' },
];

export const pageColumns: ITableColumn[] = [
  // 名称下挂访问路径：一行的宽度要放得下 path（约 42 字符），否则会被截成「private-data-management/」
  { field: 'name', title: '页面名称', minWidth: 350, align: 'left', slots: { default: 'name' } },
  // 归属模块名称由后端随列表行一并返回（moduleName），直接按列渲染，不用再查模块表
  { field: 'moduleName', title: '归属模块', width: 116, slots: { default: 'moduleName' } },
  { field: 'description', title: '描述', minWidth: 150, align: 'left', slots: { default: 'description' } },
  { field: 'status', title: '状态', width: 82, slots: { default: 'status' } },
  // 开发（工作副本）+ 各环境指针压成一行：分两列时读不出哪个才是线上版本，分两行又会撑高行高
  { field: 'version', title: '版本 / 发布', minWidth: 300, align: 'left', slots: { default: 'version' } },
  {
    field: 'author',
    title: '作者',
    width: 90,
    formatter: ({ cellValue }: { cellValue?: string }) => cellValue || '—',
  },
  { field: 'createdAt', title: '创建时间', width: 130, slots: { default: 'createdAt' } },
  { field: 'updatedAt', title: '更新时间', width: 130, slots: { default: 'updatedAt' } },
  { field: 'action', title: '操作', width: 270, fixed: 'right', slots: { default: 'action' } },
];
