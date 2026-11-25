import type { WirePage } from '../normalize';
import type { ListResult, PageMeta, PageSchema, TemplateItem } from '@free-code/types';
import { withTotal } from '../normalize';
import { requestClient } from '@/api/request';

export namespace TemplateApi {
  /**
   * TemplateVO 不返回 `moduleId`（只能按它筛）；`schema` 是裸 object，按域类型写。
   */
  export interface TemplateVO {
    id: string;
    name: string;
    description: string | null;
    previewImg: string | null;
    author: string | null;
    authorId: string | null;
    schema: PageSchema;
    createdAt: string;
    updatedAt: string;
  }

  /** 后端 GenericListDTO */
  export interface ListQuery {
    page: number;
    pageSize: number;
    keyword?: string;
  }

  /** 后端 TemplateCreateDTO（required: name）；author 由后端从登录态取 */
  export interface CreateDTO {
    name: string;
    description?: string;
    previewImg?: string;
    schema?: PageSchema;
  }

  /** 后端 TemplateUpdateDTO = CreateDTO + id（required: id + name） */
  export interface UpdateDTO extends CreateDTO {
    id: string;
  }

  /** 后端 TemplateCreatePageDTO：`id` 与 `name` 都是必填 */
  export interface CreatePageDTO {
    id: string;
    name: string;
  }
}

export async function getTemplateListApi(params: TemplateApi.ListQuery): Promise<ListResult<TemplateItem>> {
  return withTotal(await requestClient.post<WirePage<TemplateApi.TemplateVO>>('/templates/list', params));
}

export async function createTemplateApi(data: TemplateApi.CreateDTO): Promise<TemplateItem> {
  return requestClient.post<TemplateApi.TemplateVO>('/templates/create', data);
}

/** 部分更新可用；名称必填的老约定仍在文档里，调用方通常把 name 一起带上 */
export async function updateTemplateApi(id: string, partial: Omit<TemplateApi.UpdateDTO, 'id'>): Promise<TemplateItem> {
  return requestClient.post<TemplateApi.TemplateVO>('/templates/update', { id, ...partial });
}

export async function getTemplateDetailApi(id: string): Promise<TemplateApi.TemplateVO | null> {
  return requestClient.get<TemplateApi.TemplateVO | null>('/templates/detail', { params: { id } });
}

/** 删除模板 */
export async function deleteTemplateApi(id: string): Promise<void> {
  await requestClient.post('/templates/delete', { id });
}

/** 用模板创建页面（克隆 schema 为新草稿）；返回 PageMetaVO，与域类型 PageMeta 同形。 */
export async function createPageFromTemplateApi(templateId: string, name: string): Promise<PageMeta> {
  const body: TemplateApi.CreatePageDTO = { id: templateId, name };
  return requestClient.post<PageMeta>('/templates/create-page', body);
}
