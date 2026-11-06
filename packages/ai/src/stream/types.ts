/**
 * AI 流式接口的类型定义，字段与 docs/AI前端对接文档.md 对齐。
 *
 * 只描述传输层，不包含任何编辑器业务概念（组件树、页面 store 等）。
 */
import type { PageValidationResult } from '../plan/types';

export type AiScene = 'page_generate' | 'page_modify';

/**
 * 传输层最小请求体：`scene + message` 是所有场景的公共部分，
 * `context` 的内容由各场景自行约定。样式集生成等新场景复用这个形状，
 * 页面生成/修改场景在 `AiStreamRequest` 里把 `context` 收窄成页面字段集。
 */
export interface AiStreamSceneRequest {
  /** 首次不传，后端新建会话并在 meta 里回传 */
  conversationId?: string;
  scene: AiScene | string;
  /** 用户指令，1–60000 字符 */
  message: string;
  context?: Record<string, unknown>;
}

/**
 * 流式接口的请求体：`/ai/chat/stream` 带 `scene`，`/ai/page/generate` 由后端固定场景，
 * 只带 `planId / plan / pageSchema` 等字段，所以传输层只约束公共部分。
 */
export interface AiStreamBody {
  conversationId?: string;
  scene?: string;
  message?: string;
  [key: string]: unknown;
}

export interface AiStreamRequest extends AiStreamSceneRequest {
  pageId?: string;
  context: {
    pageSchema: Record<string, unknown>;
    selectedElementId?: string;
    componentCatalog?: Array<{ type: string; name?: string }>;
    schemaContract?: string;
    locale?: string;
  };
}

export interface AiStreamMeta {
  conversationId: string;
  userMessageId: string;
  assistantMessageId: string;
  scene: string;
  model: string;
  promptVersion: string;
  /** 带 Z 的 UTC 时间 */
  startedAt: string;
  resultTrusted: boolean;
}

export interface AiStreamDoneResult {
  /** full = 解析出 PageSchema；raw = 解析失败，只有 content 原文 */
  type: 'full' | 'raw';
  schema?: Record<string, unknown>;
  explanation?: string;
  warnings?: string[];
  parseOk: boolean;
  /** 页面场景由后端给出真实校验结果；未覆盖的场景仍为 false，前端本地校验不能省 */
  validated: boolean;
  /** P1：`/ai/page/generate` 的「结构 + 引用」校验结果 */
  validation?: PageValidationResult;
  /** P1：自动修复轮数（0 / 1），后端已修复完成，前端不重试 */
  repairRounds?: number;
  schemaBytes?: number;
  schemaHash?: string;
  /** type = raw 时的模型原始输出 */
  content?: string;
}

export interface AiStreamUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimated: boolean;
}

export interface AiStreamDone {
  conversationId: string;
  messageId: string;
  finishReason: string;
  /** 模型原始输出文本（可能含代码围栏），仅用于展示/调试 */
  content: string;
  result: AiStreamDoneResult;
  usage?: AiStreamUsage;
  durationMs?: number;
  /** 注意：在 done 顶层，不在 result 内 */
  truncated: boolean;
  /** 截断说明，可直接展示（后端给出，可能缺省） */
  truncatedMessage?: string;
  reasoningChars?: number;
  model?: string;
  upstreamModel?: string | null;
}

export interface AiStreamErrorPayload {
  code: number;
  message: string;
  retryable: boolean;
  conversationId?: string;
  assistantMessageId?: string;
  /** 已收到并保存了部分内容 */
  partial: boolean;
}

export type AiStreamEvent =
  | { type: 'meta'; data: AiStreamMeta }
  | { type: 'reasoning'; data: { content: string } }
  | { type: 'delta'; data: { content: string } }
  | { type: 'ping'; data: Record<string, never> }
  | { type: 'done'; data: AiStreamDone };
