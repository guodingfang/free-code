import type { KnowledgeDocType, KnowledgeSensitivity } from '@/api';

export type YuqueMode = 'doc' | 'sync';

export const MODE_OPTIONS: Array<{ key: YuqueMode; label: string }> = [
  { key: 'doc', label: '单篇导入' },
  { key: 'sync', label: '子树同步' },
];

/** 与后端 max-docs-per-sync 默认值一致；超上限后端返回 1001，不会静默截断 */
export const YUQUE_SYNC_MAX_LIMIT = 200;

export interface YuqueFormState {
  /** 语雀文档链接，优先于 slug / docId */
  docUrl: string;
  /** 纯数字按 docId 传，否则按 slug 传 */
  docKey: string;
  limit: number;
  moduleId: string;
  docType: KnowledgeDocType;
  tags: string[];
  sensitivity: KnowledgeSensitivity;
  failFast: boolean;
}

export const createYuqueForm = (): YuqueFormState => ({
  docUrl: '',
  docKey: '',
  limit: YUQUE_SYNC_MAX_LIMIT,
  moduleId: '',
  docType: 'requirement',
  tags: [],
  sensitivity: 'internal',
  failFast: false,
});

export const formatElapsed = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** 纯数字视为 docId，其余按 slug；两者都是后端合法入参 */
export const resolveDocKey = (raw: string): { docId?: string; slug?: string } => {
  const value = raw.trim();
  if (!value) return {};
  return /^\d+$/.test(value) ? { docId: value } : { slug: value };
};
