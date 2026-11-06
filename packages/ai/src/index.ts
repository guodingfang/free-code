import 'vue-element-plus-x/styles/index.css';

// AI 助手：多轮对话、历史会话、结果应用
export {
  AiChat,
  AiChatPanel,
  AiMarkdown,
  AiMessageItem,
  AiPlanCard,
  AiResultCard,
  looksLikeMarkdown,
  toCodeFence,
} from './chat';
export type { AiConversationItem } from './chat';

// 轻量助手：贴着当前内容的一次性生成
export { AiInlineAssistant, useAiGenerate, configureAiRuntime, getAiRuntime } from './assistant';
export type { AiInlineAssistantProps, AiGenerateTurn, AiRuntime, AiRuntimeConfig } from './assistant';

// 场景规则与结构化草稿
export * from './scenes';
export * from './drafts';

export * from './types';
export * from './json';
export { mockRequest } from './mock';
export { resolveAiPageGenerateUrl, resolveAiStreamUrl, streamAiChat, streamAiChatEvents } from './stream/chatStream';
export type { AiStreamHandlers, AiStreamOptions } from './stream/chatStream';
export { AiStreamApiError } from './stream/errors';
export type { AiStreamApiErrorOptions, AiStreamErrorStage } from './stream/errors';
export type * from './stream/types';

// P1 先规划后生成
export * from './plan';
