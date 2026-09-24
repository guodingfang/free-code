import type { PageSchema } from '@free-code/types';
import { requestClient } from '@/api/request';

/**
 * 页面详情。
 *
 * 页面详情/演示页的响应**就是** `PageSchema`（后端把整份 schema 原样返回），所以这里没有
 * wire VO、也不需要 `toXxxItem()` —— 与 `apps/editor/src/api/modules/page.ts` 同一处理。
 *
 * `null` = 后端没给数据（含业务失败时解包给出的空 data），调用方据此走回落分支。
 */
export async function getPageApi(pageId: string): Promise<PageSchema | null> {
  return requestClient.get<PageSchema | null>('/pages/detail', { params: { id: pageId } });
}

/** 演示页面（无 pageId 时兜底） */
export async function getDemoPageApi(): Promise<PageSchema | null> {
  return requestClient.get<PageSchema | null>('/demo');
}

/**
 * 记录一次访问（预览计入看板统计）。
 *
 * 返回值是 `void`：调用方 fire-and-forget（配 `.catch(() => undefined)`），今天那层
 * 「`code !== 0` 就什么都不做」的语义由此保持 —— 统计失败不该影响页面渲染。
 */
export async function trackVisitApi(): Promise<void> {
  await requestClient.post('/dashboard/visit');
}
