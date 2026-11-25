import type {
  ComponentAssetContent,
  ComponentCategory,
  ComponentCreateParams,
  ComponentListResult,
  ComponentStatus,
  ComponentUpdateParams,
  ComponentVO,
} from '@free-code/types';
import { requestClient } from '@/api/request';
import type { WirePage } from '../normalize';
import { toStringArray, toStringId, withTotal } from '../normalize';

export namespace ComponentApi {
  /** 后端 PgComponent：`type` 是**类别**，`schema`（system/business）与 `content`（composite）互斥 */
  export interface PgComponent {
    id: number | string;
    code: string;
    type?: string;
    name: string;
    groupName?: string | null;
    icon?: string | null;
    description?: string | null;
    status?: number;
    sort?: number | null;
    version?: string | null;
    author?: string | null;
    authorId?: string | null;
    childTypes?: string[] | null;
    schemaRef?: string | null;
    contentRef?: string | null;
    schema?: Record<string, unknown> | null;
    content?: ComponentAssetContent | null;
    deleted?: number;
    createdAt?: string;
    updatedAt?: string;
  }

  export interface ListQuery {
    page: number;
    pageSize: number;
    keyword?: string;
    /** 组件类别；不传返回全部三类 */
    type?: ComponentCategory;
    /** 1 启用 / 0 停用 / 2 下线 / 3 废弃 */
    status?: ComponentStatus;
    /** 1 时列表额外返回 composite 的 content */
    includeContent?: number;
  }
}

function toCategory(raw: unknown): ComponentCategory {
  return raw === 'system' || raw === 'business' ? raw : 'composite';
}

function toStatus(raw: unknown): ComponentStatus {
  return raw === 0 || raw === 2 || raw === 3 ? raw : 1;
}

function toComponentItem(component: ComponentApi.PgComponent): ComponentVO {
  return {
    ...component,
    id: toStringId(component.id),
    type: toCategory(component.type),
    groupName: component.groupName ?? null,
    icon: component.icon ?? null,
    description: component.description ?? null,
    status: toStatus(component.status),
    sort: typeof component.sort === 'number' ? component.sort : null,
    version: component.version ?? null,
    author: component.author ?? null,
    authorId: component.authorId ?? null,
    childTypes: Array.isArray(component.childTypes) ? toStringArray(component.childTypes) : null,
    schemaRef: component.schemaRef ?? null,
    contentRef: component.contentRef ?? null,
    schema: component.schema ?? null,
    content: component.content ?? null,
    deleted: typeof component.deleted === 'number' ? component.deleted : 0,
    createdAt: component.createdAt ?? '',
    updatedAt: component.updatedAt ?? '',
  };
}

/** 编辑器左栏的组件面板：只取启用组件，composite 需要附带的 content 快照 */
export async function getPublishedComponentsApi(query: ComponentApi.ListQuery): Promise<ComponentListResult> {
  const page = await requestClient.post<WirePage<ComponentApi.PgComponent> | null>('/components/list', query);
  const { list, total } = withTotal(page);
  return { list: list.map(toComponentItem), total };
}

/** 存为组件；`null` = 后端没给实体（见 api/request.ts） */
export async function createComponentApi(payload: ComponentCreateParams): Promise<ComponentVO | null> {
  const component = await requestClient.post<ComponentApi.PgComponent | null>('/components/create', payload);
  return component ? toComponentItem(component) : null;
}

/** 详情带 content 快照：组合组件内容编辑模式靠它把资产载入画布 */
export async function getComponentDetailApi(id: string): Promise<ComponentVO | null> {
  const component = await requestClient.get<ComponentApi.PgComponent | null>('/components/detail', { params: { id } });
  return component ? toComponentItem(component) : null;
}

/** 组合组件内容写回：`/components/update` 是整份更新，元数据要原样带上，否则被置空 */
export async function updateComponentApi(payload: ComponentUpdateParams): Promise<ComponentVO | null> {
  const component = await requestClient.post<ComponentApi.PgComponent | null>('/components/update', payload);
  return component ? toComponentItem(component) : null;
}
