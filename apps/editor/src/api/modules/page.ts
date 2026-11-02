import type { ComponentConfigItem, PageConfig, PageMeta, PageSchema, StyleSet, SystemSettings } from '@free-code/types';
import type { ModuleContext } from '@free-code/store';
import { createDefaultPageConfig, resolveMicroAppConfig } from '@free-code/types';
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
}

/** 线上 schema → 域类型：补齐 `config`；不补则读 `config.props.*` 的地方（如页面设置面板）会白屏。 */
function toPageSchema(schema: PageApi.PageSchemaWire | null): PageSchema | null {
  if (!schema) return null;
  return { ...schema, config: toPageConfig(schema.config) };
}

function toPageConfig(raw: unknown): PageConfig {
  const defaults = createDefaultPageConfig();
  const source = (raw ?? {}) as Partial<PageConfig>;
  const api = source.api ?? defaults.api;
  return {
    props: source.props ?? defaults.props,
    style: source.style ?? defaults.style,
    scopeCss: source.scopeCss ?? defaults.scopeCss,
    scopeStyle: source.scopeStyle ?? defaults.scopeStyle,
    events: Array.isArray(source.events) ? source.events : defaults.events,
    // 页面级子应用配置随 schema 落库；resolve 同时剥掉旧版本遗留的 appName / delivery / allowedOrigins
    microApp: resolveMicroAppConfig(source),
    // sourceType 在线上是裸 string（不是枚举），收窄成联合类型
    api: {
      sourceType: api.sourceType === 'api' ? 'api' : 'json',
      id: api.id ?? '',
      source: api.source ?? {},
      sourceField: api.sourceField ?? '',
    },
  };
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

/** 返回 `null` = 后端没给实体（业务失败时解包为空 data），调用方据此走失败分支。 */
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

/** 发布：版本 +1 + 快照；返回 `null` 含义同 `savePageSchemaApi` */
export async function publishPageApi(pageId: string, operator?: string): Promise<PageMeta | null> {
  const meta = await requestClient.post<PageApi.PageMetaVO | null>('/pages/publish', { id: pageId, operator });
  return meta ? toPageMeta(meta) : null;
}

export async function getDemoPageApi(): Promise<PageSchema | null> {
  const schema = await requestClient.get<PageApi.PageSchemaWire | null>('/demo');
  return toPageSchema(schema);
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
