import type { PageSchema, PreviewEnv } from '@free-code/types';
import { authorizedPublicRendererRequestClient, publicRendererRequestClient } from '../request';
import { toPublishedPageRuntime } from './publishedPageSnapshot';
import type { PublishedPageRuntime } from './publishedPageSnapshot';
import type { StyleSetApi } from './styleSet';

export namespace PublishedPageApi {
  export type PageSnapshot = Partial<PageSchema> & Record<string, unknown>;

  export interface PublicModuleVO {
    id: number | string;
    code?: string;
    name?: string;
    status?: number | string;
    icon?: string;
    envs?: Record<string, unknown> | null;
    styleSetIds?: Array<number | string> | null;
    interceptors?: Record<string, unknown> | null;
  }

  export interface PublicDictItemVO {
    code?: string;
    label?: string;
    sort?: number | string;
    ext?: Record<string, unknown>;
  }

  export interface PublicDictVO {
    id?: number | string;
    dictType?: string;
    dictTypeName?: string;
    items?: PublicDictItemVO[] | null;
  }

  export interface PublicVariableVO {
    id?: string;
    code?: string;
    name?: string;
    valueType?: string;
    value?: unknown;
    description?: string;
    status?: number | string;
  }

  export interface PublicDataSourceVO {
    id?: number | string;
    code?: string;
    name?: string;
    status?: number | string;
    sourceType?: string;
    url?: string;
    method?: string;
    headers?: Record<string, unknown> | null;
    params?: Record<string, unknown> | null;
    body?: unknown;
    result?: { code?: string; codeValue?: number; data?: string; msg?: string } | null;
    mockData?: unknown;
    interceptors?: Record<string, unknown> | null;
  }

  export interface PublishedPageVO {
    page?: PageSnapshot | null;
    module?: PublicModuleVO | null;
    styleSets?: StyleSetApi.PgStyleSet[] | null;
    dicts?: PublicDictVO[] | null;
    variables?: PublicVariableVO[] | null;
    dataSources?: PublicDataSourceVO[] | null;
  }
}

export type { PublishedPageRuntime };

/** 按「模块 slug + 页面路径」定位页面；后端未上线该能力前会返回业务失败码，由调用方降级 */
export interface PublishedPageLocator {
  moduleSlug: string;
  /** 页面路径原文（可含多段）；后端按 `path_norm`（小写规范化）匹配 */
  path: string;
}

/**
 * 取已发布页面。两种定位方式互斥：`pageId` 或 `locator`。
 *
 * `locator` 分支的后端契约见 `docs/后端配合清单-页面路径访问.md`；
 * 后端上线前调用会拿到业务失败码（1404 / 1405），调用方要能给出可读提示而不是白屏。
 */
export async function getPublishedPageApi(
  pageId: string | undefined,
  env?: PreviewEnv,
  locator?: PublishedPageLocator,
): Promise<PublishedPageRuntime | null> {
  const requiresAuth = env !== undefined && env !== 'prod';
  const client = requiresAuth ? authorizedPublicRendererRequestClient : publicRendererRequestClient;
  const base = requiresAuth ? { env } : {};
  const params = locator ? { ...base, moduleSlug: locator.moduleSlug, path: locator.path } : { ...base, id: pageId };
  const data = await client.get<PublishedPageApi.PublishedPageVO | null>('/pages/published', { params });
  return data ? toPublishedPageRuntime(data) : null;
}
