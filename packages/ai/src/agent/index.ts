/**
 * Agent 服务的前端能力入口（`@free-code/ai/agent`）。
 * 不进包桶入口：聊天模式不需要它，避免无条件加载。
 */

export * from './types';
export * from './result';
export * from './normalize';
export * from './labels';
export { AiStreamApiError } from '../stream/errors';
export { resolveAgentStreamUrl, streamAgentRunEvents } from './stream';
export type { AgentStreamOptions } from './stream';
