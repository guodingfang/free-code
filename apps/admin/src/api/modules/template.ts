import type { WirePage } from '../normalize';
import type { ListResult, PageMeta, PageSchema, TemplateItem } from '@free-code/types';
import { withTotal } from '../normalize';
import { requestClient } from '@/api/request';

export namespace TemplateApi {
  /**
   * 后端 TemplateVO：响应从不返回 `moduleId`（列表可按它筛），视图层不要读；
   * `schema` 在快照里是裸 `object`（PageSchema 不在 components.schemas 里），这里按域类型写。
   */
  export interface TemplateVO {
    id: string;
    name: string;
    description: string;
    previewImg: string;
    author: string;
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

  /** 后端 TemplateCreateDTO（required: name） */
  export interface CreateDTO {
    name: string;
    description?: string;
    previewImg?: string;
    author?: string;
    schema?: PageSchema;
  }

  /** 后端 TemplateUpdateDTO = CreateDTO + id（required: id + name） */
  export interface UpdateDTO extends CreateDTO {
    id: string;
  }

  /**
   * 后端 TemplateCreatePageDTO：`id` 与 `name` 都是必填。⚠️ 当前只发 `id` + `author`（漏了 `name`），后端会回 1001。
   * 既有契约 bug，只记录不改；改法是让调用方把模板名带上。
   */
  export interface CreatePageDTO {
    id: string;
    author?: string;
  }
}

export async function getTemplateListApi(params: TemplateApi.ListQuery): Promise<ListResult<TemplateItem>> {
  return withTotal(await requestClient.post<WirePage<TemplateApi.TemplateVO>>('/templates/list', params));
}

export async function createTemplateApi(data: TemplateApi.CreateDTO): Promise<TemplateItem> {
  return requestClient.post<TemplateApi.TemplateVO>('/templates', data);
}

export async function updateTemplateApi(
  id: string,
  partial: Omit<TemplateApi.UpdateDTO, 'id' | 'name'>,
): Promise<TemplateItem> {
  return requestClient.post<TemplateApi.TemplateVO>('/templates/update', { id, ...partial });
}

/** 删除模板。`operator` 与兄弟模块一样保留在签名里但**不发送**（HEAD 的既有行为，未改） */
export async function deleteTemplateApi(id: string, operator?: string): Promise<void> {
  await requestClient.post('/templates/delete', { id });
}

/** 用模板创建页面（克隆 schema 为新草稿）；返回 PageMetaVO，与域类型 PageMeta 同形。 */
export async function createPageFromTemplateApi(templateId: string, author: string): Promise<PageMeta> {
  const body: TemplateApi.CreatePageDTO = { id: templateId, author };
  return requestClient.post<PageMeta>('/templates/create-page', body);
}
