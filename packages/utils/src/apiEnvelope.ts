import type { ApiResponse } from '@free-code/types';

/**
 * 业务信封（`ApiResponse`）的客户端约定 —— **只在需要"非零 code 就是错误"的地方用**。
 *
 * 背景（真实后端的约定，见 docs 的接口文档）：**业务失败也走 HTTP 200**，
 * 只有 `code === 0` 才是成功。所以 `axios` 的 `try/catch` 抓不到业务失败，
 * 每个调用点都得自己看 `code`——本仓现有约 100 处这样的判断，形如
 * `if (response.code !== 0) { ElMessage.error(response.message); return; }`。
 * 本模块把这些重复判断收敛成 `unwrap()`：成功返回 `data`，失败抛 `ApiError`，
 * 让调用点用 `try/catch` 表达"成功路径"。
 *
 * ⚠️ **不能把它（平台信封 `code === 0`）塞进 axios 拦截器。** 同一个 `pageApiClient` 实例还在给
 * "外部系统数据源"用（`packages/store/src/modules/data/requestPipeline.ts` 的
 * `pageApiClient.request(pendingRequest)`，URL 是用户配的外部地址，信封形状由接口自己配置的
 * `result` 映射决定）。在拦截器里按平台信封解包会打爆每一个数据源 —— pageApiClient 里只做
 * **按请求携带的 `apiResult` 映射**做成功码校验，
 * 与本模块的平台信封无关。渲染器预览也靠"不抛"活着
 * （`apps/renderer/src/views/demo/index.tsx` 的 `getPage` 失败回落演示页）。
 * 所以这里只提供**函数**，由调用点显式选择要不要用。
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

/** 业务失败。`message` 优先用后端原文（它本来就是中文、已面向用户）。 */
export class ApiError extends Error {
  readonly code: number;
  /** 后端原始信封，便于调用点取 data（有些接口失败时也带 data） */
  readonly response?: ApiResponse<unknown>;

  constructor(code: number, message: string, response?: ApiResponse<unknown>) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.response = response;
  }
}

/** 判断一个值是不是业务信封（只看三个必填字段在不在） */
export function isApiResponse(value: unknown): value is ApiResponse<unknown> {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.code === 'number' && 'data' in candidate;
}

/**
 * 解信封：`code === 0` 返回 `data`，否则抛 `ApiError`。
 *
 * 三个不那么显然的点：
 *  1. **`code === 0` 且 `data === null` 是成功**（删除类接口就返回 `data: null`），
 *     必须正常返回 `null`，不能当成失败。
 *  2. 非信封响应抛 `ApiError(NON_ENVELOPE_CODE)`，而不是返回 `undefined` ——
 *     静默的 `undefined` 会让"页面空白"变成一个查不出原因的谜（`authRefresh.ts` 已为
 *     刷新路径记过同一个坑）。
 *  3. 抛出的 message **优先用后端的**，后端没给才回落到码表文案。
 */
export function unwrap<T>(response: ApiResponse<T> | unknown): T {
  if (!isApiResponse(response)) {
    throw new ApiError(NON_ENVELOPE_CODE, '响应不是预期的 JSON 信封（检查接口路径与代理配置）');
  }
  if (response.code === 0) return response.data as T;
  const fallback = API_ERROR_MESSAGES[response.code] || '请求失败';
  throw new ApiError(response.code, response.message || fallback, response);
}

/** 把任意错误转成一句可以直接弹给用户的文案（`ApiError` 用 message，其余按未知错误兜底） */
export function messageOf(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message || '请求失败';
  return '请求失败';
}
