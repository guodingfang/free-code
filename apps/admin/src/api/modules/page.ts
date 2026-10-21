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
    /** 后端按 moduleId 派生的模块名称（无需再查模块列表） */
    moduleName?: string | null;
    status: string;
    version: number;
    author: string;
    previewImg: string;
    deleted: number;
    createdAt: string;
    updatedAt: string;
  }

  /**
   * 列表查询：直接透传域类型 `PageListQuery`（请求体就是它）。
   *
   * 已核对快照 `PageListDTO`：`{ page, pageSize, keyword, status, deleted: boolean }` ——
   * 五个字段名字与类型**都对得上**，所以这里一个都不转。回收站就是 `deleted: true`。
   */
  export interface ListQuery extends PageListQuery {}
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

/** 页面列表（过滤软删/关键字/状态 + 分页，按更新时间倒序） */
export async function getPageListApi(query: PageApi.ListQuery): Promise<PageListResult> {
  const page = await requestClient.post<WirePage<PageApi.PageMetaVO>>('/pages/list', query);
  const { list, total } = withTotal(page);
  return { list: list.map(toPageMeta), total };
}

/**
 * 读取页面工作副本。
 * 快照里 `Pageschema` 没有字段表（就是个裸 object），沿用现有声明。
 */
export async function getPageApi(pageId: string): Promise<PageSchema | null> {
  return requestClient.get<PageSchema | null>('/pages/detail', { params: { id: pageId } });
}

/** 新建空页面（草稿，version=1） */
export async function createPageApi(params: { name: string; description?: string; author: string }): Promise<PageMeta> {
  return toPageMeta(await requestClient.post<PageApi.PageMetaVO>('/pages', params));
}

/** 保存页面工作副本 */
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
 * 设置页面归属模块。
 *
 * 只调 `/pages/module` 就够了：2026-10-21 实测 `/pages/detail` 会按元信息里的归属模块
 * 回填 `moduleId` / `moduleName`，编辑器与渲染器判定页面归属模块（进而加载模块关联样式集）
 * 读的正是这份数据。此前那版「读 schema 再整份回写 moduleId」的补丁是在后端未同步时的
 * 权宜之计，现在反而危险：整份 schema 回写会覆盖期间别人对页面内容的修改，故移除。
 */
export async function setPageModuleApi(pageId: string, moduleId: string | null): Promise<PageMeta> {
  return toPageMeta(await requestClient.post<PageApi.PageMetaVO>('/pages/module', { id: pageId, moduleId }));
}

/** 发布：状态 published、版本 +1、写版本快照 */
export async function publishPageApi(pageId: string, operator?: string): Promise<PageMeta> {
  return toPageMeta(await requestClient.post<PageApi.PageMetaVO>('/pages/publish', { id: pageId }));
}

/** 下线 */
export async function offlinePageApi(pageId: string, operator?: string): Promise<PageMeta> {
  return toPageMeta(await requestClient.post<PageApi.PageMetaVO>('/pages/offline', { id: pageId }));
}

/** 复制页面（恒为草稿） */
export async function copyPageApi(pageId: string, operator?: string): Promise<PageMeta> {
  return toPageMeta(await requestClient.post<PageApi.PageMetaVO>('/pages/copy', { id: pageId, author: operator }));
}

/** 软删除（进回收站） */
export async function softDeletePageApi(pageId: string, operator?: string): Promise<void> {
  await requestClient.post('/pages/delete', { id: pageId });
}

/** 从回收站恢复。快照里返回的是 `PageMetaVO`（旧声明写的 `null`，是错的） */
export async function restorePageApi(pageId: string, operator?: string): Promise<PageMeta> {
  return toPageMeta(await requestClient.post<PageApi.PageMetaVO>('/pages/restore', { id: pageId }));
}

/** 彻底删除（连带删 schemas/versions） */
export async function hardDeletePageApi(pageId: string, operator?: string): Promise<void> {
  await requestClient.post('/pages/delete', { id: pageId, force: true });
}

/**
 * 版本列表（按版本倒序）。
 * 快照里这个接口的响应没有命名 schema，沿用现有声明（裸数组）并加空值守卫。
 */
export async function getPageVersionsApi(pageId: string): Promise<PageVersionRecord[]> {
  const versions = await requestClient.post<PageVersionRecord[]>('/pages/versions', { id: pageId });
  return Array.isArray(versions) ? versions : [];
}

/**
 * 版本回滚：用快照覆盖工作副本，置草稿。
 * 快照里响应是 untyped `Map`（形状未核实），沿用现有声明 `PageMeta`，视图只用它判成功。
 */
export async function rollbackPageApi(pageId: string, version: number, operator?: string): Promise<PageMeta> {
  return requestClient.post<PageMeta>('/pages/rollback', { id: pageId, version });
}

/**
 * 已发布页面另存为模板。
 *
 * ⚠️ 规格里 `TemplateCreatePageDTO` 的 `id` 与 `name` **都是必填**，这里只发了 `id` + `author` ——
 * 后端会回 1001。这是既有的契约缺口，本次只标注不改（见计划「只记录在案」#2）。
 * 响应同样是 untyped `Map`，沿用现有声明。
 */
export async function saveAsTemplateApi(pageId: string, operator?: string): Promise<TemplateItem> {
  return requestClient.post<TemplateItem>('/pages/template', { id: pageId, author: operator });
}
