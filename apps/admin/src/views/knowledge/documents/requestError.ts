import { API_ERROR_MESSAGES, ApiError, NON_ENVELOPE_CODE } from '@free-code/utils';

/**
 * 网关 / Nginx 拒绝大文件时返回的是 413 或空 body，拿不到业务 code（见后端答复 6.11）；
 * 这里统一按「文件过大 / 传输失败」给文案，不要让用户看到「系统异常」。
 */
function describeTransportError(status: number): string {
  if (status === 413) return '文件过大，服务拒绝了本次上传，请压缩到 50MB 以内后重试。';
  if (status === 504) return '请求超时，服务可能仍在后台处理，请稍后刷新列表确认。';
  if (status >= 500) return '服务暂时不可用（可能是文件过大或代理中断），请稍后刷新确认结果。';
  return `请求失败（HTTP ${status}），请稍后重试。`;
}

/**
 * 上传 / Confluence 用 body 模式自行判 code，业务失败会以 `ApiError` 抛到这里；
 * 传输层失败（网关 413、代理 504、空 body）则是 `request()` 抛出的响应体，可能是字符串或信封。
 */
export function describeKnowledgeError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === NON_ENVELOPE_CODE) {
      return '服务未返回可解析的内容（通常是文件超过网关限制或代理中断），请压缩文件后重试。';
    }
    return error.message;
  }
  if (typeof error === 'string' && error.trim()) return error.trim();
  if (error && typeof error === 'object') {
    const candidate = error as {
      code?: unknown;
      message?: unknown;
      response?: { status?: unknown };
    };
    const status = candidate.response?.status;
    if (typeof status === 'number' && status >= 400) return describeTransportError(status);
    if (typeof candidate.code === 'number') {
      return typeof candidate.message === 'string' && candidate.message
        ? candidate.message
        : API_ERROR_MESSAGES[candidate.code] || '请求失败';
    }
    if (typeof candidate.message === 'string' && candidate.message) return candidate.message;
  }
  return '请求失败，请稍后重试';
}
