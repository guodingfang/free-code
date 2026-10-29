import type { AiDraftStatus } from '../drafts/types';

/** 一次生成（一条需求 + 对应的模型输出）；value 是业务模块归一化后的结果 */
export interface AiGenerateTurn {
  prompt: string;
  status: AiDraftStatus;
  content: string;
  reasoningChars: number;
  value: unknown | null;
  warnings: string[];
  error: string;
  truncated: boolean;
}
