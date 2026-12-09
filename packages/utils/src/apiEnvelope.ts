import type { ApiResponse } from '@free-code/types';

/**
 * 只用于「非零 code 即失败」的调用点；不要塞进 axios 拦截器，pageApiClient 还要给外部数据源复用。
 */

/** 文档给的业务码表。`message` 只作兜底：后端返回的中文 message 才是面向用户的那句。 */
export const API_ERROR_MESSAGES: Record<number, string> = {
  0: '成功',
  1001: '请求参数错误',
  1002: '未认证或登录已过期',
  1003: '没有操作权限',
  1100: '资源不存在',
  1101: '资源已存在',
  1102: '存在关联引用，无法操作',
  1200: '业务处理失败',
  5000: '服务器内部错误',
};

/** 响应根本不是信封（代理配错返回 HTML、网关返回纯文本等）。这个码不在后端码表里，是客户端专用。 */
export const NON_ENVELOPE_CODE = -1;

/** 业务失败。`message` 优先用后端原文。 */
export class ApiError extends Error {
  readonly code: number;
  /** 后端原始信封，便于调用点取 data（有些接口失败时也带 data） */
  readonly response?: ApiResponse<unknown>;
  /**
   * 失败响应里的 `data`（成功才走 `data` 返回，失败时它只能挂在这里）。
   * 业务拒绝经常靠它给可操作信息，如 `already_in_library` 带的 `caseId`。
   *
   * ⚠️ 不能塞进 `response`：`RequestClient.request` 的 catch 一旦见 `.response` 就按 axios
   * 响应去解包 `.response.data`，业务码与文案会整个丢掉。
   */
  readonly payload?: unknown;

  constructor(code: number, message: string, response?: ApiResponse<unknown>, payload?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.response = response;
    this.payload = payload;
  }
}

export function isApiResponse(value: unknown): value is ApiResponse<unknown> {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.code === 'number' && 'data' in candidate;
}

/** 解信封：成功返回 data；非信封响应抛 ApiError 而不是静默 undefined。 */
export function unwrap<T>(response: ApiResponse<T> | unknown): T {
  if (!isApiResponse(response)) {
    throw new ApiError(NON_ENVELOPE_CODE, '响应不是预期的 JSON 信封（检查接口路径与代理配置）');
  }
  if (response.code === 0) return response.data as T;
  const fallback = API_ERROR_MESSAGES[response.code] || '请求失败';
  throw new ApiError(response.code, response.message || fallback, response);
}

/** 把任意错误转成一句可直接弹给用户的文案 */
export function messageOf(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message || '请求失败';
  return '请求失败';
}
