import type {
  ComponentConfigItem,
  PageEnv,
  PageMeta,
  PagePublishResult,
  PageSchema,
  PageVersionRecord,
  StyleSet,
  SystemSettings,
} from '@free-code/types';
import type { ModuleContext } from '@free-code/store';
import { isPageEnv, resolvePageConfig } from '@free-code/types';
import { requestClient } from '@/api/request';
import { toStyleSetItem } from './styleSet';
import type { StyleSetApi } from './styleSet';
import { toSystemSettings } from './system';
import type { SystemApi } from './system';

export namespace PageApi {
  /** 后端 PageMetaVO：`status` 是裸 string（入口收窄），`deleted` 是 integer 0/1。 */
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

  /** 线上形状：后端原样存取 schema，**`config` 可能为空或缺失**（实测 `GET /demo` 返回 `{}`），出参一律过 `toPageSchema` 补齐。 */
  export type PageSchemaWire = Omit<PageSchema, 'config'> & { config?: unknown };

  /** `GET /pages/bootstrap` 的 data：非页面资源由后端降级成 `null` / `[]`，故都可空。 */
  export interface PageBootstrapVO {
    page?: PageApi.PageSchemaWire | null;
    module?: unknown;
    styleSets?: StyleSetApi.PgStyleSet[] | null;
    componentConfigs?: ComponentConfigItem[] | null;
    settings?: SystemApi.SysSettings | null;
  }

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

/** 线上 schema → 域类型：补齐 `config`；不补则读 `config.props.*` 的地方（如页面设置面板）会白屏。 */
function toPageSchema(schema: PageApi.PageSchemaWire | null): PageSchema | null {
  if (!schema) return null;
  return { ...schema, config: resolvePageConfig(schema.config) };
}

/** `status` 收窄成三态（未知值落 draft）；只用于显示，不写回后端。 */
function toPageMeta(meta: PageApi.PageMetaVO): PageMeta {
  return {
    ...meta,
    status: meta.status === 'published' ? 'published' : meta.status === 'offline' ? 'offline' : 'draft',
  };
}

export async function getPageApi(pageId: string): Promise<PageSchema | null> {
  const schema = await requestClient.get<PageApi.PageSchemaWire | null>('/pages/detail', { params: { id: pageId } });
  return toPageSchema(schema);
}

/** 返回 `null` = 后端没给实体（业务失败时解包为空 data），调用方据此走失败分支；操作人由后端从登录态取。 */
export async function savePageSchemaApi(params: { pageId: string; schema: PageSchema }): Promise<PageMeta | null> {
  const meta = await requestClient.post<PageApi.PageMetaVO | null>('/pages/update', {
    id: params.pageId,
    schema: params.schema,
  });
  return meta ? toPageMeta(meta) : null;
}

/** 发布：版本 +1 + 快照；env 缺省 `prod`（后端默认）。响应是聚合快照，只收敛出新版本号 */
export async function publishPageApi(pageId: string, env?: PageEnv): Promise<PagePublishResult> {
  const data = await requestClient.post<PageApi.PublishVO | null>('/pages/publish', { id: pageId, env });
  const raw = data?.page?.version;
  const version = typeof raw === 'number' ? raw : typeof raw === 'string' && raw !== '' ? Number(raw) : null;
  return { version: version !== null && Number.isFinite(version) ? version : null };
}

export async function getDemoPageApi(): Promise<PageSchema | null> {
  const schema = await requestClient.get<PageApi.PageSchemaWire | null>('/demo');
  return toPageSchema(schema);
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

/** 预览可用环境只能由版本记录反推（未发布的页面没有任何指针）；响应无命名 schema，加空值守卫 */
export async function getPageVersionsApi(pageId: string): Promise<PageVersionRecord[]> {
  const versions = await requestClient.post<PageApi.PageVersionVO[]>('/pages/versions', { id: pageId });
  return Array.isArray(versions) ? versions.map(toPageVersionRecord) : [];
}

/** 启动聚合数据；`module` 与 `ModuleVO` 同源，只消费 name / envs / interceptors / styleSetIds。 */
export interface PageBootstrap {
  page: PageSchema;
  /** 页面归属模块；页面未关联模块 / 模块已被删时是 null（后端降级，不是业务失败） */
  module: ModuleContext | null;
  /** 模块关联的样式集，顺序与 `module.styleSetIds` 一致；不存在的 id 后端已跳过 */
  styleSets: StyleSet[];
  /** 全量组件配置；线上 id / disabled 是 integer，由 store 的 setConfigs 统一归一 */
  componentConfigs: ComponentConfigItem[];
  /** 系统设置；后端这一步降级时为 null，调用方保留默认值 */
  settings: SystemSettings | null;
}

/** 只做形状守卫：null / 数组都不算模块 */
function toBootstrapModule(raw: unknown): ModuleContext | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  return raw as ModuleContext;
}

/** 一次取齐启动所需的 5 类数据；**只有页面取不到才算业务失败**（抛错 → 调用方回落演示页）。 */
export async function getPageBootstrapApi(pageId: string): Promise<PageBootstrap | null> {
  const data = await requestClient.get<PageApi.PageBootstrapVO | null>('/pages/bootstrap', {
    params: { id: pageId },
  });
  const page = toPageSchema(data?.page ?? null);
  if (!page) return null;
  const styleSets = data?.styleSets;
  const componentConfigs = data?.componentConfigs;
  const settings = data?.settings;
  return {
    page,
    module: toBootstrapModule(data?.module),
    styleSets: Array.isArray(styleSets) ? styleSets.map(toStyleSetItem) : [],
    componentConfigs: Array.isArray(componentConfigs) ? componentConfigs : [],
    settings: settings ? toSystemSettings(settings) : null,
  };
}
