import type { KnowledgeDocType, KnowledgeSensitivity } from '@/api';

export type ConfluenceMode = 'page' | 'space';

export const SPACE_KEY_PATTERN = /^[A-Za-z0-9_~.-]{1,64}$/;

export const MODE_OPTIONS: Array<{ key: ConfluenceMode; label: string }> = [
  { key: 'page', label: '单页导入' },
  { key: 'space', label: '空间同步' },
];

export interface ConfluenceFormState {
  pageId: string;
  pageUrl: string;
  spaceKey: string;
  label: string;
  limit: number;
  moduleId: string;
  docType: KnowledgeDocType;
  tags: string[];
  sensitivity: KnowledgeSensitivity;
  failFast: boolean;
  archiveMissing: boolean;
}

export const createConfluenceForm = (): ConfluenceFormState => ({
  pageId: '',
  pageUrl: '',
  spaceKey: '',
  label: '',
  limit: 50,
  moduleId: '',
  docType: 'requirement',
  tags: [],
  sensitivity: 'internal',
  failFast: false,
  archiveMissing: false,
});

export const formatElapsed = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
