import type {
  ComponentAssetContent,
  ComponentCategory,
  ComponentCreateParams,
  ComponentImportItem,
  ComponentImportResult,
  ComponentListResult,
  ComponentStatus,
  ComponentUpdateParams,
  ComponentVO,
} from '@free-code/types';
import { requestClient } from '@/api/request';
import type { WirePage } from '../normalize';
import { toStringArray, toStringId, withTotal } from '../normalize';

export namespace ComponentApi {
  /** 后端 PgComponent：`type` 是类别，`status` integer，`version` string；`schema` / `content` 仅详情或列表 includeContent=1 返回 */
  export interface PgComponent {
    id: string | number;
    code: string;
    type: string;
    name: string;
    groupName: string | null;
    icon?: string | null;
    description: string | null;
    status: number | string;
    sort: number | string | null;
    version: string | null;
    author: string | null;
    authorId: string | null;
    childTypes: string[] | null;
    schemaRef: string | null;
    contentRef: string | null;
    schema?: Record<string, unknown> | null;
    content?: ComponentAssetContent | null;
    deleted: number | string;
    createdAt: string;
    updatedAt: string;
  }

  export interface ListQuery {
    page: number;
    pageSize: number;
    keyword?: string;
    type?: ComponentCategory;
    status?: ComponentStatus;
    groupName?: string;
    includeContent?: number;
  }
}

/** status 只认 0/1/2/3，其余按启用兜底（1） */
function toComponentStatus(raw: unknown): ComponentStatus {
  const status = Number(raw);
  return status === 0 || status === 2 || status === 3 ? status : 1;
}

function toComponentItem(component: ComponentApi.PgComponent): ComponentVO {
  return {
    ...component,
    id: toStringId(component.id),
    type: component.type === 'system' || component.type === 'business' ? component.type : 'composite',
    icon: component.icon ?? null,
    status: toComponentStatus(component.status),
    sort: component.sort === null || component.sort === '' ? null : Number(component.sort),
    deleted: Number(component.deleted) || 0,
    childTypes: Array.isArray(component.childTypes) ? toStringArray(component.childTypes) : null,
    schema: component.schema ?? null,
    content: component.content ?? null,
  };
}

export async function getComponentListApi(params: ComponentApi.ListQuery): Promise<ComponentListResult> {
  const page = await requestClient.post<WirePage<ComponentApi.PgComponent>>('/components/list', params);
  const { list, total } = withTotal(page);
  return { list: list.map(toComponentItem), total };
}

export async function getComponentDetailApi(id: string): Promise<ComponentVO | null> {
  const component = await requestClient.get<ComponentApi.PgComponent | null>('/components/detail', { params: { id } });
  return component ? toComponentItem(component) : null;
}

export async function createComponentApi(data: ComponentCreateParams): Promise<ComponentVO> {
  return toComponentItem(await requestClient.post<ComponentApi.PgComponent>('/components/create', data));
}

export async function updateComponentApi(data: ComponentUpdateParams): Promise<ComponentVO> {
  return toComponentItem(await requestClient.post<ComponentApi.PgComponent>('/components/update', data));
}

/** 启停 / 下线 / 废弃都走 update；请求体与新建同形，`code` 必须原样回传（后端会比对，不同值 1200） */
export async function updateComponentStatusApi(
  component: Pick<ComponentVO, 'id' | 'code' | 'name' | 'type'>,
  status: ComponentStatus,
): Promise<ComponentVO> {
  return toComponentItem(
    await requestClient.post<ComponentApi.PgComponent>('/components/update', {
      id: component.id,
      code: component.code,
      name: component.name,
      type: component.type,
      status,
    }),
  );
}

/** 按 code upsert；整批一个事务，任一项失败整批回滚 */
export async function importComponentsApi(params: { items: ComponentImportItem[] }): Promise<ComponentImportResult> {
  return requestClient.post<ComponentImportResult>('/components/import', params);
}

export async function deleteComponentApi(id: string): Promise<void> {
  await requestClient.post('/components/delete', { id });
}
