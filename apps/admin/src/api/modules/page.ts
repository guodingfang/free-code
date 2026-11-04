import type {
  PageDeployParams,
  PageEnv,
  PageEnvPointer,
  PageListQuery,
  PageListResult,
  PageMeta,
  PagePublishResult,
  PageSchema,
  PageVersionRecord,
  TemplateItem,
} from '@free-code/types';
import { isPageEnv } from '@free-code/types';
import { requestClient } from '@/api/request';
import type { WirePage } from '../normalize';
import { withTotal } from '../normalize';

export namespace PageApi {
  /** 后端 PageMetaVO：`status` 是裸 string（无 enum），域类型为三态；`deleted` 是 integer 0/1（后端无删除时间字段）。 */
  export interface PageMetaVO {
    id: string;
    name: string;
    description: string | null;
    moduleId: string | null;
    moduleName?: string | null;
    status: string;
    version: number;
    author: string | null;
    authorId?: string | null;
    /** 仅列表接口返回；单页操作为 null，未部署为 [] */
    envs?: PageEnvVO[] | null;
    previewImg: string | null;
    deleted: number;
    createdAt: string;
    updatedAt: string;
  }

  /** 后端 PageEnvVO */
  export interface PageEnvVO {
    pageId: string;
    env: string;
    version: number;
    operator: string | null;
    operatorId?: string | null;
    deployedAt: string;
  }

  /** 请求体即 PageListQuery，字段与快照 PageListDTO 完全一致（含 moduleId）；回收站 = deleted: true */
  export interface ListQuery extends PageListQuery {}

  /** 后端 publish 返回发布后的聚合快照（与 `/pages/published` 同形），页面元信息只保证 `page.version` */
  export interface PublishVO {
    page?: { version?: number | string | null } | null;
  }

  /** 后端 PageVersionVO：`envs` 是当前指向该版本的环境，未部署为 [] */
  export interface PageVersionVO {
    id: string;
    pageId: string;
    version: number;
    operator: string | null;
    operatorId?: string | null;
    remark: string | null;
    createdAt: string;
    envs?: string[] | null;
  }
}

function toEnvPointer(raw: PageApi.PageEnvVO): PageEnvPointer | null {
  if (!isPageEnv(raw.env)) return null;
  return {
    pageId: String(raw.pageId),
    env: raw.env,
    version: Number(raw.version),
    operator: raw.operator ?? null,
    operatorId: raw.operatorId ?? null,
    deployedAt: raw.deployedAt,
  };
}

/** status 裸 string → 三态兜底 draft；该值只用于显示，从不写回 */
function toPageMeta(meta: PageApi.PageMetaVO): PageMeta {
  return {
    ...meta,
    author: meta.author ?? null,
    authorId: meta.authorId ?? null,
    status: meta.status === 'published' ? 'published' : meta.status === 'offline' ? 'offline' : 'draft',
    envs: Array.isArray(meta.envs)
      ? meta.envs.map(toEnvPointer).filter((pointer): pointer is PageEnvPointer => pointer !== null)
      : null,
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

/** 作者由后端从登录态取，请求体不再带 author */
export async function createPageApi(params: { name: string; description?: string }): Promise<PageMeta> {
  return toPageMeta(await requestClient.post<PageApi.PageMetaVO>('/pages/create', params));
}

/** 操作人由后端从登录态取，请求体不再带 operator */
export async function savePageSchemaApi(params: { pageId: string; schema: PageSchema }): Promise<PageMeta> {
  return toPageMeta(
    await requestClient.post<PageApi.PageMetaVO>('/pages/update', {
      id: params.pageId,
      schema: params.schema,
    }),
  );
}

/** 只调 `/pages/module`：整份 schema 回写会覆盖期间别人对页面内容的修改。 */
export async function setPageModuleApi(pageId: string, moduleId: string | null): Promise<PageMeta> {
  return toPageMeta(await requestClient.post<PageApi.PageMetaVO>('/pages/module', { id: pageId, moduleId }));
}

/**
 * 发布：env 缺省 `prod`（后端默认）；只会把该环境指针指向新版本，其它环境不动。
 * 响应不再是 PageMeta，而是发布后的聚合快照，只收敛出新版本号。
 */
export async function publishPageApi(pageId: string, env?: PageEnv): Promise<PagePublishResult> {
  const data = await requestClient.post<PageApi.PublishVO | null>('/pages/publish', { id: pageId, env });
  const raw = data?.page?.version;
  const version = typeof raw === 'number' ? raw : typeof raw === 'string' && raw !== '' ? Number(raw) : null;
  return { version: version !== null && Number.isFinite(version) ? version : null };
}

/** 下线：传 env 只摘该环境指针；不传 = 下线全部环境（旧行为） */
export async function offlinePageApi(pageId: string, env?: PageEnv): Promise<PageMeta> {
  return toPageMeta(await requestClient.post<PageApi.PageMetaVO>('/pages/offline', { id: pageId, env }));
}

/** 部署已有版本到环境：不产生新版本、不改工作副本、不改页面 status / version */
export async function deployPageVersionApi(params: PageDeployParams): Promise<PageEnvPointer> {
  return requestClient.post<PageEnvPointer>('/pages/deploy', params);
}

export async function copyPageApi(pageId: string): Promise<PageMeta> {
  return toPageMeta(await requestClient.post<PageApi.PageMetaVO>('/pages/copy', { id: pageId }));
}

export async function softDeletePageApi(pageId: string): Promise<void> {
  await requestClient.post('/pages/delete', { id: pageId });
}

/** 快照里返回 PageMetaVO */
export async function restorePageApi(pageId: string): Promise<PageMeta> {
  return toPageMeta(await requestClient.post<PageApi.PageMetaVO>('/pages/restore', { id: pageId }));
}

export async function hardDeletePageApi(pageId: string): Promise<void> {
  await requestClient.post('/pages/delete', { id: pageId, force: true });
}

/** `envs` 归一成小写白名单，历史 / 异常值直接丢弃；顺序沿用后端 test → pre → prod */
function toPageVersionRecord(version: PageApi.PageVersionVO): PageVersionRecord {
  return {
    ...version,
    operator: version.operator ?? null,
    operatorId: version.operatorId ?? null,
    remark: version.remark ?? null,
    envs: Array.isArray(version.envs) ? version.envs.filter(isPageEnv) : [],
  };
}

/** 响应无命名 schema（裸数组），加空值守卫 */
export async function getPageVersionsApi(pageId: string): Promise<PageVersionRecord[]> {
  const versions = await requestClient.post<PageApi.PageVersionVO[]>('/pages/versions', { id: pageId });
  return Array.isArray(versions) ? versions.map(toPageVersionRecord) : [];
}

/** 响应是 untyped Map（形状未核实），沿用 PageMeta，视图只判成功 */
export async function rollbackPageApi(pageId: string, version: number): Promise<PageMeta> {
  return requestClient.post<PageMeta>('/pages/rollback', { id: pageId, version });
}

/** 后端 TemplateCreatePageDTO 的 id 与 name 都必填，name 缺失会回 1001（模板名不能为空） */
export async function saveAsTemplateApi(params: {
  pageId: string;
  name: string;
  description?: string;
}): Promise<TemplateItem> {
  return requestClient.post<TemplateItem>('/pages/template', {
    id: params.pageId,
    name: params.name,
    description: params.description,
  });
}
