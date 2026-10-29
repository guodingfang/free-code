import type { AiStreamDone } from '../stream/types';

export type AiDraftStatus = 'streaming' | 'done' | 'error' | 'aborted';

export interface AiDraftParseResult {
  value: unknown | null;
  error?: string;
  warnings?: string[];
}

export type AiDraftParser = (done: AiStreamDone) => AiDraftParseResult;
