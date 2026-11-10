import type { ITableColumn } from '@free-code/plugins/vxe-grid';
import Calculator from '~icons/lucide/calculator';
import Database from '~icons/lucide/database';
import FileText from '~icons/lucide/file-text';
import Info from '~icons/lucide/info';

export type MetricSectionKey = 'overview' | 'calc' | 'datasources' | 'documents';

export interface MetricSectionDef {
  key: MetricSectionKey;
  label: string;
  icon: any;
  description: string;
}

export const SECTION_META: MetricSectionDef[] = [
  { key: 'overview', label: '概览', icon: Info, description: '指标定义、基础信息与关联概况。' },
  { key: 'calc', label: '计算口径', icon: Calculator, description: '计算方式、统计粒度与公式 / 取值引用。' },
  {
    key: 'datasources',
    label: '数据源绑定',
    icon: Database,
    description: '远程取数的数据源与字段映射；同一数据源的多环境是独立记录。',
  },
  {
    key: 'documents',
    label: '关联文档',
    icon: FileText,
    description: '引用该指标的文档；在文档详情的「关联」页签里建立文档 → 指标关联。',
  },
];

export const dataSourceLinkColumns: ITableColumn[] = [
  { field: 'targetName', title: '数据源', minWidth: 180, align: 'left', slots: { default: 'targetName' } },
  { field: 'env', title: '环境', width: 80, slots: { default: 'env' } },
  { field: 'priority', title: '优先级', width: 80 },
  { field: 'fieldMappings', title: '字段映射', minWidth: 260, align: 'left', slots: { default: 'fieldMappings' } },
  { field: 'stale', title: '状态', width: 100, slots: { default: 'stale' } },
  { field: 'action', title: '操作', width: 80, fixed: 'right', slots: { default: 'action' } },
];

export const documentLinkColumns: ITableColumn[] = [
  { field: 'targetName', title: '文档', minWidth: 220, align: 'left', slots: { default: 'targetName' } },
  { field: 'linkType', title: '关联类型', width: 100, slots: { default: 'linkType' } },
  { field: 'evidenceChunkId', title: '证据切块', width: 130, slots: { default: 'evidenceChunkId' } },
  { field: 'stale', title: '状态', width: 100, slots: { default: 'stale' } },
  { field: 'action', title: '操作', width: 80, fixed: 'right', slots: { default: 'action' } },
];
