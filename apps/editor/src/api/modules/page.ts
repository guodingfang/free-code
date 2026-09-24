import type { PageMeta, PageSchema } from '@free-code/types';
import { requestClient } from '@/api/request';

export namespace PageApi {
  /**
   * 后端 PageMetaVO（快照 #/components/schemas/PageMetaVO）。
   *
   * `status` 在快照里是裸 `string`（没有 enum），域类型是 `'draft' | 'published' | 'offline'` —— 入口收窄；
   * `deleted` 是 **integer 0/1**（后端没有「删除时间」字段，域类型也是这样声明的）。
   */
  export interface PageMetaVO {
    id: string;
    name: string;
    description: string;
    moduleId: string | null;
    status: string;
    version: number;
    author: string;
    previewImg: string;
    deleted: number;
    createdAt: string;
    updatedAt: string;
  }
}

/**
 * PageMetaVO → 域类型 PageMeta：`status` 收窄成三态。
 * 快照里 `PageMetaVO.status` 是**裸 string、没有枚举**，这里按前端既有的三态兜底
 * （未知值落 draft）；该值只会被显示，从不写回后端（发布/下线/回滚都是独立接口）。
 */
function toPageMeta(meta: PageApi.PageMetaVO): PageMeta {
  return {
    ...meta,
    status: meta.status === 'published' ? 'published' : meta.status === 'offline' ? 'offline' : 'draft',
  };
}

/** 读取页面工作副本（管理端 /editor?pageId=x 加载） */
export async function getPageApi(pageId: string): Promise<PageSchema | null> {
  return requestClient.get<PageSchema | null>('/pages/detail', { params: { id: pageId } });
}

/**
 * 保存工作副本（顶栏「保存」/ PageData 面板）。
 *
 * 返回 `null` = **后端没给实体**。写接口的返回值可空，是因为业务失败时解包给的是空 data
 * （见 `api/request.ts` 的说明），调用方据此走「保存失败」分支 —— 与今天判 `code !== 0` 等价。
 */
export async function savePageSchemaApi(params: {
  pageId: string;
  schema: PageSchema;
  operator?: string;
}): Promise<PageMeta | null> {
  const meta = await requestClient.post<PageApi.PageMetaVO | null>('/pages/update', {
    id: params.pageId,
    schema: params.schema,
    operator: params.operator,
  });
  return meta ? toPageMeta(meta) : null;
}

/** 发布（顶栏「发布」）：版本 +1 + 快照。返回 `null` 的含义同 `savePageSchemaApi` */
export async function publishPageApi(pageId: string, operator?: string): Promise<PageMeta | null> {
  const meta = await requestClient.post<PageApi.PageMetaVO | null>('/pages/publish', { id: pageId, operator });
  return meta ? toPageMeta(meta) : null;
}

/** 演示页面（无 pageId 时兜底，数据在 mock-server） */
export async function getDemoPageApi(): Promise<PageSchema | null> {
  return requestClient.get<PageSchema | null>('/demo');
}
