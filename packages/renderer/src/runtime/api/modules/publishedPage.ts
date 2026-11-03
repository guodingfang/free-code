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

export async function getPublishedPageApi(pageId: string, env?: PreviewEnv): Promise<PublishedPageRuntime | null> {
  const requiresAuth = env !== undefined && env !== 'prod';
  const client = requiresAuth ? authorizedPublicRendererRequestClient : publicRendererRequestClient;
  const data = await client.get<PublishedPageApi.PublishedPageVO | null>('/pages/published', {
    params: requiresAuth ? { id: pageId, env } : { id: pageId },
  });
  return data ? toPublishedPageRuntime(data) : null;
}
