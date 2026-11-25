import type { PageSchema } from '@free-code/types';
import { requestClient } from '@/api/request';

/**
 * 模板（`/api/templates/**`）。
 *
 * 编辑器只在「编辑模板」模式下用它：把模板 schema 当成一份临时页面载入画布，
 * 保存写回模板而不是页面工作副本。所以只封装详情与更新两个接口。
 */
export namespace TemplateApi {
  /** 后端 TemplateVO；`moduleId` 不在返回里（只能按它筛） */
  export interface TemplateVO {
    id: string;
    name: string;
    description: string | null;
    previewImg: string | null;
    author: string | null;
    authorId: string | null;
    moduleId?: string | null;
    schema: PageSchema;
    createdAt: string;
    updatedAt: string;
  }

  /**
   * 后端 TemplateUpdateDTO = CreateDTO + id。
   * 部分更新可用（只传 description 也能通过校验），但名称必填的记录仍在文档里，
   * 所以保存时把 name 一起带上。
   */
  export interface UpdateDTO {
    id: string;
    name?: string;
    description?: string;
    previewImg?: string;
    schema?: PageSchema;
  }
}

export async function getTemplateDetailApi(templateId: string): Promise<TemplateApi.TemplateVO | null> {
  return requestClient.get<TemplateApi.TemplateVO | null>('/templates/detail', { params: { id: templateId } });
}

export async function updateTemplateApi(payload: TemplateApi.UpdateDTO): Promise<TemplateApi.TemplateVO | null> {
  return requestClient.post<TemplateApi.TemplateVO | null>('/templates/update', payload);
}
