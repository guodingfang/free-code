import type {
  PageListQuery,
  PageListResult,
  PageMeta,
  PageSchema,
  PageVersionRecord,
  TemplateItem,
} from '@free-code/types';
import { requestClient } from '@/api/request';
import type { WirePage } from '../normalize';
import { withTotal } from '../normalize';

export namespace PageApi {
  /**
   * 后端 PageMetaVO：`status` 是裸 string（无 enum），域类型为三态；
   * `deleted` 是 integer 0/1（后端无删除时间字段）。
   */
  export interface PageMetaVO {
    id: string;
    name: string;
    description: string;
    moduleId: string | null;
    moduleName?: string | null;
    status: string;
    version: number;
    author: string;
    previewImg: string;
    deleted: number;
    createdAt: string;
    updatedAt: string;
  }

  /** 请求体即 PageListQuery，字段与快照 PageListDTO 完全一致；回收站 = deleted: true */
  export interface ListQuery extends PageListQuery {}
}

/** status 裸 string → 三态兜底 draft；该值只用于显示，从不写回 */
function toPageMeta(meta: PageApi.PageMetaVO): PageMeta {
  return {
    ...meta,
    status: meta.status === 'published' ? 'published' : meta.status === 'offline' ? 'offline' : 'draft',
  };
}

export async function getPageListApi(query: PageApi.ListQuery): Promise<PageListResult> {
  const page = await requestClient.post<WirePage<PageApi.PageMetaVO>>('/pages/list', query);
  const { list, total } = withTotal(page);
  return { list: list.map(toPageMeta), total };
}

/** 快照里 Pageschema 无字段表（裸 object），沿用现有声明 */
export async function getPageApi(pageId: string): Promise<PageSchema | null> {
  return requestClient.get<PageSchema | null>('/pages/detail', { params: { id: pageId } });
}

export async function createPageApi(params: { name: string; description?: string; author: string }): Promise<PageMeta> {
  return toPageMeta(await requestClient.post<PageApi.PageMetaVO>('/pages', params));
}

export async function savePageSchemaApi(params: {
  pageId: string;
  schema: PageSchema;
  operator?: string;
}): Promise<PageMeta> {
  return toPageMeta(
    await requestClient.post<PageApi.PageMetaVO>('/pages/update', {
      id: params.pageId,
      schema: params.schema,
      operator: params.operator,
    }),
  );
}

/**
 * 只调 `/pages/module`：`/pages/detail` 会按元信息回填 moduleId/moduleName。
 * 不要走整份 schema 回写，会覆盖期间别人对页面内容的修改。
 */
export async function setPageModuleApi(pageId: string, moduleId: string | null): Promise<PageMeta> {
  return toPageMeta(await requestClient.post<PageApi.PageMetaVO>('/pages/module', { id: pageId, moduleId }));
}

/** 发布：状态 published、版本 +1、写版本快照 */
export async function publishPageApi(pageId: string, operator?: string): Promise<PageMeta> {
  return toPageMeta(await requestClient.post<PageApi.PageMetaVO>('/pages/publish', { id: pageId }));
}

export async function offlinePageApi(pageId: string, operator?: string): Promise<PageMeta> {
  return toPageMeta(await requestClient.post<PageApi.PageMetaVO>('/pages/offline', { id: pageId }));
}

export async function copyPageApi(pageId: string, operator?: string): Promise<PageMeta> {
  return toPageMeta(await requestClient.post<PageApi.PageMetaVO>('/pages/copy', { id: pageId, author: operator }));
}

export async function softDeletePageApi(pageId: string, operator?: string): Promise<void> {
  await requestClient.post('/pages/delete', { id: pageId });
}

/** 快照里返回 PageMetaVO（旧声明的 null 是错的） */
export async function restorePageApi(pageId: string, operator?: string): Promise<PageMeta> {
  return toPageMeta(await requestClient.post<PageApi.PageMetaVO>('/pages/restore', { id: pageId }));
}

export async function hardDeletePageApi(pageId: string, operator?: string): Promise<void> {
  await requestClient.post('/pages/delete', { id: pageId, force: true });
}

/** 响应无命名 schema（裸数组），加空值守卫 */
export async function getPageVersionsApi(pageId: string): Promise<PageVersionRecord[]> {
  const versions = await requestClient.post<PageVersionRecord[]>('/pages/versions', { id: pageId });
  return Array.isArray(versions) ? versions : [];
}

/** 响应是 untyped Map（形状未核实），沿用 PageMeta，视图只判成功 */
export async function rollbackPageApi(pageId: string, version: number, operator?: string): Promise<PageMeta> {
  return requestClient.post<PageMeta>('/pages/rollback', { id: pageId, version });
}

/**
 * ⚠️ 规格要求 TemplateCreatePageDTO 的 id 与 name 都必填，这里只发 id + author，后端会回 1001
 * （既有契约缺口，只记录在案）。响应为 untyped Map。
 */
export async function saveAsTemplateApi(pageId: string, operator?: string): Promise<TemplateItem> {
  return requestClient.post<TemplateItem>('/pages/template', { id: pageId, author: operator });
}
