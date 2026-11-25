import { getAccessToken, formatAccessToken } from './authRefresh';

/**
 * 带认证的二进制取图。
 *
 * 网关只从 `Authorization` 头取 token，不支持 query 传 token；`<img src>` 是浏览器发的
 * 请求、带不了这个头，于是未认证时返回的仍是 **HTTP 200 + JSON `{code:1002}`**，
 * 页面上只表现为一个破图。所以必须 fetch 拿 blob 再转 objectURL。
 */

export interface AuthenticatedBlobResult {
  blob: Blob;
  /** 用完必须 `URL.revokeObjectURL` */
  objectUrl: string;
}

export class BlobFetchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BlobFetchError';
  }
}

function resolveBaseURL(): string {
  return typeof import.meta !== 'undefined' ? (import.meta as any).env?.VITE_BASE_URL || '/api' : '/api';
}

/** 拼出可直接交给 `fetchAuthenticatedBlob` 的绝对路径；`path` 以 `/` 开头 */
export function resolveApiUrl(path: string): string {
  const base = resolveBaseURL().replace(/\/$/, '');
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

/**
 * 取二进制并校验「真的是期望的类型」。
 * 未认证 / 不存在时后端会以 200 + JSON 回信封，因此不能只判 `res.ok`；
 * 必须按 `blob.type` 判断，否则会把一段 JSON 当成图片塞进 `<img>`。
 */
export async function fetchAuthenticatedBlob(
  url: string,
  options: { expect?: 'image' | 'any'; signal?: AbortSignal } = {},
): Promise<AuthenticatedBlobResult> {
  const expect = options.expect ?? 'image';
  const token = getAccessToken();
  const response = await fetch(url, {
    method: 'GET',
    headers: token ? { Authorization: formatAccessToken(token) } : {},
    ...(options.signal ? { signal: options.signal } : {}),
  });

  if (!response.ok) {
    throw new BlobFetchError(`取图失败（HTTP ${response.status}）`);
  }

  const blob = await response.blob();
  if (expect === 'image' && !blob.type.startsWith('image/')) {
    // 后端把「未认证 / 已删除」也回成 200，这里换个能指导用户的文案
    const hint = blob.type.includes('json')
      ? '响应不是图片，可能未认证或文件已不存在'
      : `响应类型是 ${blob.type || '空'}`;
    throw new BlobFetchError(hint);
  }

  return { blob, objectUrl: URL.createObjectURL(blob) };
}

/** 释放 objectURL，重复调用安全 */
export function revokeBlobUrl(objectUrl: string | undefined | null): void {
  if (objectUrl) URL.revokeObjectURL(objectUrl);
}
