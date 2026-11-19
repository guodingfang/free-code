/**
 * Agent 展示文案：工具名、状态、错误码。统一放包里，编辑器与后续管理端都用同一份，
 * 避免同一条错误在两处写成两种说法。
 */

import type { AgentRunStatus } from './types';

export const AGENT_TOOL_LABELS: Record<string, string> = {
  get_page: '查询页面',
  search_knowledge: '知识检索',
  list_components: '组件目录',
  list_metrics: '指标定义',
  plan_page: '生成规划',
  confirm_plan: '确认规划',
  generate_page: '生成页面',
  modify_page: '修改页面',
};

export const AGENT_STATUS_LABELS: Record<AgentRunStatus, string> = {
  running: '执行中',
  succeeded: '已完成',
  failed: '失败',
  cancelled: '已取消',
};

/** 步骤状态只区分三类，未知值按运行中展示（步骤不阻塞主流程） */
export const AGENT_STEP_STATUS_LABELS: Record<string, string> = {
  running: '进行中',
  succeeded: '成功',
  failed: '失败',
};

export const AGENT_ERROR_MESSAGES: Record<number, string> = {
  400: '没有可保存的页面草稿',
  401: '登录已失效，请重新登录',
  404: '运行不存在或已过期',
  409: '没有可取消的任务，或状态已变化',
  /** 请求体校验失败（如 mode 非法、goal 为空） */
  1001: '请求参数不合法，请刷新页面后重试',
  1003: '权限不足（需要页面发布权限）',
  1200: '规划或生成失败，请稍后重试',
  429: '当前有 3 个 AI 任务在跑，请等待或取消其中一个',
  5000: '服务内部错误，请稍后重试',
};

export function agentToolLabel(tool: string): string {
  return AGENT_TOOL_LABELS[tool] || tool || '未知步骤';
}

export function agentStepStatusLabel(status: string): string {
  return AGENT_STEP_STATUS_LABELS[status] || status || '—';
}

/**
 * 后端自带的 message 优先（它才知道具体原因），缺省才用码表；
 * 两者都没有时给一句可操作的话，而不是空字符串。
 */
export function agentErrorMessage(code?: number | null, message?: string | null): string {
  if (message && message.trim()) return message.trim();
  if (code != null && AGENT_ERROR_MESSAGES[code]) return AGENT_ERROR_MESSAGES[code];
  return 'Agent 服务暂时不可用，请稍后重试';
}

/** 单个用户的并发 Agent 任务上限（后端 429 的判定依据，与前端本地闸门一致） */
export const AGENT_CONCURRENCY_LIMIT = 3;

/**
 * 是否是「并发超限」：后端在进入 Agent 循环**之前**就拒绝，返回普通 JSON（HTTP 429 + code 1200），
 * 不创建 Run、也不产生任何 SSE 事件。这条要单独给可操作提示，不能混进「规划失败」。
 */
export function isAgentConcurrencyError(error: { code?: number; status?: number } | null | undefined): boolean {
  if (!error) return false;
  return error.status === 429 || error.code === 429;
}

/** 并发超限的提示：文档要求明确告诉用户「有几个在跑 + 怎么释放」 */
export function agentConcurrencyMessage(): string {
  return `当前有 ${AGENT_CONCURRENCY_LIMIT} 个 AI 任务在跑，请等待或取消其中一个后再试`;
}
