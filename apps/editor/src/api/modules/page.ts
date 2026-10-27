import type { ComponentConfigItem, PageConfig, PageMeta, PageSchema, StyleSet, SystemSettings } from '@free-code/types';
import type { ModuleContext } from '@free-code/store';
import { createDefaultPageConfig } from '@free-code/types';
import { requestClient } from '@/api/request';
import { toStyleSetItem } from './styleSet';
import type { StyleSetApi } from './styleSet';
import { toSystemSettings } from './system';
import type { SystemApi } from './system';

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

  /**
   * 页面详情 / 演示页的线上形状。
   *
   * 后端把整份 schema 当不透明 JSON 原样存取，**`config` 可能是空对象或整个缺失** ——
   * 真实网关 `GET /demo` 实测返回 `config: {}`（2026-09-30），后端播种 / 直接建的页面同理。
   * 而域类型 `PageSchema.config` 六个字段全是必填，所以这里把 `config` 放宽成 `unknown`，
   * 出参一律过 `toPageSchema` 补齐。
   */
  export type PageSchemaWire = Omit<PageSchema, 'config'> & { config?: unknown };

  /**
   * `GET /pages/bootstrap` 的 data（快照 #/components/schemas/PageBootstrapVO）。
   *
   * 规格里 `page` / `settings` 是裸 object、`module` 是 ModuleVO，这里按实际消费到的
   * 字段收窄；非页面资源由后端降级成 `null` / `[]`，所以都可空。
   */
  export interface PageBootstrapVO {
    page?: PageApi.PageSchemaWire | null;
    module?: unknown;
    styleSets?: StyleSetApi.PgStyleSet[] | null;
    componentConfigs?: ComponentConfigItem[] | null;
    settings?: SystemApi.SysSettings | null;
  }
}

/**
 * 线上 schema → 域类型 `PageSchema`：把 `config` 补成六字段齐全。
 *
 * **不做这一步会炸渲染**：`config: {}` 会被 `pageStore.setPageData()` 原样存进去，此后任何
 * `pageStore.config.props.xxx` 的读取都是 `Cannot read properties of undefined` ——
 * 编辑器「设置」面板就是读 `config.props.interceptors` 时整块白掉的
 * （`LeftPanel/components/PageSetting/index.tsx`）。
 */
function toPageSchema(schema: PageApi.PageSchemaWire | null): PageSchema | null {
  if (!schema) return null;
  return { ...schema, config: toPageConfig(schema.config) };
}

/** 缺字段按 `createDefaultPageConfig()` 补；已给的字段一律原样保留 */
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
    // sourceType 在线上是裸 string（不是枚举），收窄成联合类型
    api: {
      sourceType: api.sourceType === 'api' ? 'api' : 'json',
      id: api.id ?? '',
      source: api.source ?? {},
      sourceField: api.sourceField ?? '',
    },
  };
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
  const schema = await requestClient.get<PageApi.PageSchemaWire | null>('/pages/detail', { params: { id: pageId } });
  return toPageSchema(schema);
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

/** 演示页面（无 pageId 时兜底，由后端提供） */
export async function getDemoPageApi(): Promise<PageSchema | null> {
  const schema = await requestClient.get<PageApi.PageSchemaWire | null>('/demo');
  return toPageSchema(schema);
}

/**
 * 编辑器启动聚合数据（归一后的形状）。
 *
 * `page` 与 `GET /pages/detail` 同源；`module` 与 `GET /modules/detail` 的 `ModuleVO` 同源，
 * 编辑器只消费其中 `name / envs / interceptors / styleSetIds` 四项。
 */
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

/** 模块详情透传：字段与 `ModuleVO` 同源，只做形状守卫（null / 数组都不算模块） */
function toBootstrapModule(raw: unknown): ModuleContext | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  return raw as ModuleContext;
}

/**
 * 编辑器启动聚合数据（`GET /pages/bootstrap`）。
 *
 * 一次拿齐页面工作副本、归属模块、模块关联样式集、全量组件配置与系统设置，
 * 取代启动时的 5 条请求。**只有页面本身取不到才是业务失败**（抛错，调用方回落演示页）；
 * 其余资源后端已降级成 `null` / `[]`，不影响页面打开。
 */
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
