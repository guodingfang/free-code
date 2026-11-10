import type { PageBootstrap } from '@/api';
import { getPageBootstrapApi } from '@/api';

/**
 * 入口可在 mount 前调用，视图挂载后复用同一请求；只依赖 api 层，避免把 bootstrap 的
 * store / 样式集目录带进入口 chunk。保留 60s，避免「请求先完成、路由 chunk 后到」时重复发请求。
 */
const cache = new Map<string, Promise<PageBootstrap | null>>();
const CACHE_TTL_MS = 60_000;

export function prefetchPageBootstrap(pageId: string): Promise<PageBootstrap | null> {
  const cached = cache.get(pageId);
  if (cached) return cached;
  const request = getPageBootstrapApi(pageId).catch(() => null);
  cache.set(pageId, request);
  window.setTimeout(() => {
    if (cache.get(pageId) === request) cache.delete(pageId);
  }, CACHE_TTL_MS);
  return request;
}

/** 视图侧消费：取走缓存并立即清理，后续挂载重新请求。 */
export function takePageBootstrap(pageId: string): Promise<PageBootstrap | null> {
  const request = prefetchPageBootstrap(pageId);
  void request.finally(() => {
    if (cache.get(pageId) === request) cache.delete(pageId);
  });
  return request;
}
