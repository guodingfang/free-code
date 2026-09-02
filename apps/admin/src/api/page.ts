import type {
  ApiResponse,
  PageListQuery,
  PageListResult,
  PageMeta,
  PageSchema,
  PageVersionRecord,
  TemplateItem,
} from '@free-code/types';
import { del, get, post, put } from './request';

/** 页面列表（过滤软删/关键字/状态 + 分页，按更新时间倒序） */
export async function getPageList(query: PageListQuery): Promise<ApiResponse<PageListResult>> {
  return get<PageListResult>('/pages', query);
}

/** 读取页面工作副本 */
export async function getPage(pageId: string): Promise<ApiResponse<PageSchema | null>> {
  return get<PageSchema | null>(`/pages/${pageId}`);
}

/** 新建空页面（草稿，version=1） */
export async function createPage(params: { name: string; description?: string; author: string }): Promise<ApiResponse<PageMeta>> {
  return post<PageMeta>('/pages', params);
}

/** 保存页面工作副本 */
export async function savePageSchema(params: { pageId: string; schema: PageSchema; operator?: string }): Promise<ApiResponse<PageMeta>> {
  return put<PageMeta>(`/pages/${params.pageId}`, { schema: params.schema, operator: params.operator });
}

/** 设置页面归属模块（同步写 meta + schema） */
export async function setPageModule(pageId: string, moduleId: string | null, operator?: string): Promise<ApiResponse<PageMeta>> {
  return post<PageMeta>(`/pages/${pageId}/module`, { moduleId, operator });
}

/** 发布：状态 published、版本 +1、写版本快照 */
export async function publishPage(pageId: string, operator?: string): Promise<ApiResponse<PageMeta>> {
  return post<PageMeta>(`/pages/${pageId}/publish`, { operator });
}

/** 下线 */
export async function offlinePage(pageId: string, operator?: string): Promise<ApiResponse<PageMeta>> {
  return post<PageMeta>(`/pages/${pageId}/offline`, { operator });
}

/** 复制页面（恒为草稿） */
export async function copyPage(pageId: string, operator?: string): Promise<ApiResponse<PageMeta>> {
  return post<PageMeta>(`/pages/${pageId}/copy`, { operator });
}

/** 软删除（进回收站） */
export async function softDeletePage(pageId: string, operator?: string): Promise<ApiResponse<null>> {
  return del<null>(`/pages/${pageId}`, undefined, { operator });
}

/** 从回收站恢复 */
export async function restorePage(pageId: string, operator?: string): Promise<ApiResponse<null>> {
  return post<null>(`/pages/${pageId}/restore`, { operator });
}

/** 彻底删除（连带删 schemas/versions） */
export async function hardDeletePage(pageId: string, operator?: string): Promise<ApiResponse<null>> {
  return del<null>(`/pages/${pageId}`, { permanent: 1 }, { operator });
}

/** 版本列表（按版本倒序） */
export async function getPageVersions(pageId: string): Promise<ApiResponse<PageVersionRecord[]>> {
  return get<PageVersionRecord[]>(`/pages/${pageId}/versions`);
}

/** 版本回滚：用快照覆盖工作副本，置草稿 */
export async function rollbackPage(pageId: string, version: number, operator?: string): Promise<ApiResponse<PageMeta>> {
  return post<PageMeta>(`/pages/${pageId}/rollback`, { version, operator });
}

/** 已发布页面另存为模板 */
export async function saveAsTemplate(pageId: string, operator?: string): Promise<ApiResponse<TemplateItem>> {
  return post<TemplateItem>(`/pages/${pageId}/template`, { author: operator });
}
