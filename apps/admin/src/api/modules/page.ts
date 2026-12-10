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
  PageVersionValue,
  TemplateItem,
} from '@free-code/types';
import { isPageEnv } from '@free-code/types';
import { requestClient } from '@/api/request';
import type { WirePage } from '../normalize';
import { withTotal } from '../normalize';

export namespace PageApi {
  /** 后端 PageMetaVO：`status` 是裸 string（无 enum），域类型为三态；`deleted` 是 integer 0/1（后端无删除时间字段）。 */ export interface PageMetaVO {
    id: string;
    name: string;
    description: string | null;
    moduleId: string | null;
    moduleName?: string | null;
    status: string;
    /** 后端当前 int32；语义化版本落地后是 "1.0.14" 字符串 */
    version: number | string;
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
    version: number | string;
    operator: string | null;
    operatorId?: string | null;
    deployedAt: string;
  }

  /** 请求体即 PageListQuery，字段与快照 PageListDTO 完全一致（含 moduleId）；回收站 = deleted: true */
  export type ListQuery = PageListQuery;

  /** 后端 publish 返回发布后的聚合快照（与 `/pages/published` 同形），页面元信息只保证 `page.version` */
  export interface PublishVO {
    page?: { version?: number | string | null } | null;
  }

  /** 后端 PageVersionVO：`envs` 是当前指向该版本的环境，未部署为 [] */
  export interface PageVersionVO {
    id: string;
    pageId: string;
    version: number | string;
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
    // 原样保留：部署 / 回滚要把它回传给后端，转成数字会在语义化版本后变成 NaN
    version: raw.version,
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
 * 发布默认 prod，只移动该环境指针；响应是聚合快照，这里只取新版本号。
 * `version` 是用户确认过的语义化版本号（1.0.15）；后端未接受时会返回它自己的版本号，由调用方比对。
 */
export async function publishPageApi(pageId: string, env?: PageEnv, version?: string): Promise<PagePublishResult> {
  const data = await requestClient.post<PageApi.PublishVO | null>('/pages/publish', { id: pageId, env, version });
  const raw = data?.page?.version;
  return { version: raw === null || raw === undefined || raw === '' ? null : raw };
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
export async function rollbackPageApi(pageId: string, version: PageVersionValue): Promise<PageMeta> {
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

export type PageAclPermission = 'view' | 'edit' | 'publish' | 'delete';
export type PageAclSubjectType = 'user' | 'role';

/** 当前用户在该页面上的有效权限；页面无 ACL / owner / admin 时四项都是 true */
export interface PageAclMine {
  view: boolean;
  edit: boolean;
  publish: boolean;
  delete: boolean;
}

export interface PageAclEntry {
  id: string;
  pageId: string;
  subjectType: PageAclSubjectType;
  subjectId: string;
  permission: PageAclPermission;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface PageAclGrantPayload {
  pageId: string;
  subjectType: PageAclSubjectType;
  subjectId: string;
  permission: PageAclPermission;
}

const PAGE_ACL_PERMISSIONS: PageAclPermission[] = ['view', 'edit', 'publish', 'delete'];

/** ACL 的 id / pageId 规格写 integer，线上是字符串；这里统一成字符串再比较 */
function toAclPermission(raw: unknown): PageAclPermission | null {
  return typeof raw === 'string' && (PAGE_ACL_PERMISSIONS as string[]).includes(raw)
    ? (raw as PageAclPermission)
    : null;
}

function toAclSubjectType(raw: unknown): PageAclSubjectType {
  return raw === 'role' ? 'role' : 'user';
}

function toAclFlag(value: unknown): boolean {
  return value === true || value === 1 || value === '1' || value === 'true';
}

export async function getPageAclMineApi(pageId: string): Promise<PageAclMine> {
  const raw = await requestClient.get<Record<string, unknown> | null>('/pages/acl/mine', {
    params: { pageId },
  });
  // 规格里 mine 是裸 object；字段缺失一律按无权限，不能默认放行
  return {
    view: toAclFlag(raw?.view),
    edit: toAclFlag(raw?.edit),
    publish: toAclFlag(raw?.publish),
    delete: toAclFlag(raw?.delete),
  };
}

export async function getPageAclListApi(pageId: string): Promise<PageAclEntry[]> {
  const list = await requestClient.post<unknown[] | null>('/pages/acl/list', { pageId });
  if (!Array.isArray(list)) return [];
  const entries: PageAclEntry[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const raw = item as Record<string, unknown>;
    const permission = toAclPermission(raw.permission);
    if (!permission || raw.id == null) continue;
    entries.push({
      id: String(raw.id),
      pageId: String(raw.pageId ?? pageId),
      subjectType: toAclSubjectType(raw.subjectType),
      subjectId: String(raw.subjectId ?? ''),
      permission,
      createdBy: String(raw.createdBy ?? ''),
      createdAt: String(raw.createdAt ?? ''),
      updatedAt: String(raw.updatedAt ?? ''),
    });
  }
  return entries;
}

export async function grantPageAclApi(payload: PageAclGrantPayload): Promise<void> {
  await requestClient.post('/pages/acl/grant', {
    pageId: payload.pageId,
    subjectType: payload.subjectType,
    subjectId: payload.subjectId,
    permission: payload.permission,
  });
}

export async function revokePageAclApi(id: string): Promise<void> {
  await requestClient.post('/pages/acl/revoke', { id });
}
