import type { ITableColumn } from '@free-code/plugins/vxe-grid';
import History from '~icons/lucide/history';
import Info from '~icons/lucide/info';
import Layers from '~icons/lucide/layers';
import Lightbulb from '~icons/lucide/lightbulb';
import LinkIcon from '~icons/lucide/link';
import ScrollText from '~icons/lucide/scroll-text';

export type DocumentSectionKey = 'overview' | 'versions' | 'chunks' | 'content' | 'links' | 'suggestions';

export interface DocumentSectionDef {
  key: DocumentSectionKey;
  label: string;
  icon: any;
  description: string;
}

/** 详情左侧分区：标签、图标与说明（数量在组合层按已加载数据补上） */
export const SECTION_META: DocumentSectionDef[] = [
  { key: 'overview', label: '概览', icon: Info, description: '文档元数据、当前版本与切块概况。' },
  {
    key: 'versions',
    label: '版本',
    icon: History,
    description: '每次内容更新生成新版本，历史版本保留，可单独查看各版本的切块。',
  },
  {
    key: 'chunks',
    label: '切块',
    icon: Layers,
    description: '按标题切分、用于检索的片段；可切换版本查看，长文本按需展开。',
  },
  {
    key: 'content',
    label: '原文',
    icon: ScrollText,
    description: '该版本完整、规范的 Markdown；上传只保留转换结果，原始 PDF / DOCX 不再保留。',
  },
  {
    key: 'links',
    label: '关联',
    icon: LinkIcon,
    description: '文档与页面、指标的关联记录；目标缺失时标记失效。',
  },
  {
    key: 'suggestions',
    label: '待建指标',
    icon: Lightbulb,
    description: '正文自动识别的候选指标，创建为草稿指标并补全口径后才能进入 AI 规划。',
  },
];

export const versionColumns: ITableColumn[] = [
  { field: 'version', title: '版本', width: 90, slots: { default: 'version' } },
  { field: 'ingestStatus', title: '切块状态', width: 100, slots: { default: 'ingestStatus' } },
  { field: 'charCount', title: '字符数', width: 80, align: 'right' },
  { field: 'headingCount', title: '标题数', width: 70, align: 'right' },
  { field: 'chunkCount', title: '切块数', width: 70, align: 'right' },
  { field: 'operator', title: '操作人', minWidth: 90, align: 'left', slots: { default: 'operator' } },
  { field: 'createdAt', title: '创建时间', width: 160, slots: { default: 'createdAt' } },
  { field: 'action', title: '操作', width: 90, fixed: 'right', slots: { default: 'action' } },
];

export const linkColumns: ITableColumn[] = [
  { field: 'targetName', title: '目标', minWidth: 180, align: 'left', slots: { default: 'targetName' } },
  { field: 'linkType', title: '关联类型', width: 90, slots: { default: 'linkType' } },
  { field: 'stale', title: '状态', width: 90, slots: { default: 'stale' } },
  { field: 'evidenceChunkId', title: '证据切块', width: 150, slots: { default: 'evidenceChunkId' } },
  { field: 'createdAt', title: '创建时间', width: 160, slots: { default: 'createdAt' } },
  { field: 'action', title: '操作', width: 80, fixed: 'right', slots: { default: 'action' } },
];

export function targetTypeLabel(type: string): string {
  return { document: '文档', page: '页面', metric: '指标', dataSource: '数据源' }[type] || type;
}
