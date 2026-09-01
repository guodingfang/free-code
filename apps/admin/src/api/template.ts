import type { ApiResponse, ListQuery, ListResult, PageMeta, PageSchema, TemplateItem } from '@free-code/types';
import { del, get, post, put } from './request';

/** 模板列表（关键字/分页） */
export async function getTemplateList(params: ListQuery): Promise<ApiResponse<ListResult<TemplateItem>>> {
  return get<ListResult<TemplateItem>>('/templates', params);
}

export async function createTemplate(data: { name: string; description?: string; schema: PageSchema; author: string }): Promise<ApiResponse<TemplateItem>> {
  return post<TemplateItem>('/templates', data);
}

export async function updateTemplate(
  id: string,
  partial: Partial<Pick<TemplateItem, 'name' | 'description'>>,
): Promise<ApiResponse<TemplateItem>> {
  return put<TemplateItem>(`/templates/${id}`, partial);
}

export async function deleteTemplate(id: string, operator?: string): Promise<ApiResponse<null>> {
  return del<null>(`/templates/${id}`, undefined, { operator });
}

/** 用模板创建页面（克隆 schema 为新草稿） */
export async function createPageFromTemplate(templateId: string, author: string): Promise<ApiResponse<PageMeta>> {
  return post<PageMeta>(`/templates/${templateId}/create-page`, { author });
}
