import type { PageSchema } from '@free-code/types';
import { rendererRequestClient } from '../../request';

/** 响应就是 PageSchema（无 wire VO）；null = 后端没给数据（含业务失败），调用方走回落 */
export async function getPageApi(pageId: string): Promise<PageSchema | null> {
  return rendererRequestClient.get<PageSchema | null>('/pages/detail', { params: { id: pageId } });
}

export async function getDemoPageApi(): Promise<PageSchema | null> {
  return rendererRequestClient.get<PageSchema | null>('/demo');
}

/** fire-and-forget：统计失败不该影响页面渲染 */
export async function trackVisitApi(): Promise<void> {
  await rendererRequestClient.post('/dashboard/visit');
}
