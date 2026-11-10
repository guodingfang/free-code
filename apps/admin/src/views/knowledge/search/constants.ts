import type { KnowledgeChunkType, KnowledgeDocType, KnowledgeSearchMode, KnowledgeSensitivity } from '@/api';

export interface SearchFormState {
  query: string;
  /** 默认混合；embedding 未配置时会被降级成关键词，见 hybridUnavailable */
  mode: KnowledgeSearchMode;
  moduleId: string;
  docType: KnowledgeDocType | '';
  sensitivity: KnowledgeSensitivity[];
  chunkTypes: KnowledgeChunkType[];
}

export const createInitialSearchForm = (): SearchFormState => ({
  query: '',
  mode: 'hybrid',
  moduleId: '',
  docType: '',
  sensitivity: [],
  chunkTypes: [],
});

/** 混合检索的 total 是融合后的候选数（后端上限 100），不是全量命中数 */
export const HYBRID_CANDIDATE_LIMIT = 100;

/** 混合模式下的 total 是候选数，用词必须区分开，否则会被当成全量命中 */
export const searchTotalLabel = (mode?: KnowledgeSearchMode) => (mode === 'hybrid' ? '候选' : '命中');
