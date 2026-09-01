import type { ApiResponse, PageMeta, PageSchema } from '@free-code/types';
import { get, post, put } from './request';

/** 读取页面工作副本（管理端 /editor?pageId=x 加载） */
export async function getPage(pageId: string): Promise<ApiResponse<PageSchema | null>> {
  return get<PageSchema | null>(`/pages/${pageId}`);
}

/** 保存工作副本（顶栏「保存」/PageData 面板） */
export async function savePageSchema(params: { pageId: string; schema: PageSchema; operator?: string }): Promise<ApiResponse<PageMeta>> {
  return put<PageMeta>(`/pages/${params.pageId}`, { schema: params.schema, operator: params.operator });
}

/** 发布（顶栏「发布」）：版本 +1 + 快照 */
export async function publishPage(pageId: string, operator?: string): Promise<ApiResponse<PageMeta>> {
  return post<PageMeta>(`/pages/${pageId}/publish`, { operator });
}

/** 演示页面（无 pageId 时兜底，数据在 mock-server） */
export async function getDemoPage(): Promise<ApiResponse<PageSchema | null>> {
  return get<PageSchema | null>('/demo');
}
