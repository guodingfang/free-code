import type { ComponentAsset, ComponentListResult, ComponentStatus } from '@free-code/types';
import { requestClient } from '@/api/request';
import type { WirePage } from '../normalize';
import { toNumber, toStringId, withTotal } from '../normalize';

export namespace ComponentApi {
  /**
   * 后端 PgComponent：status 是 integer 但规格未给 1/2/3/4 与四态的对应关系（不猜）；
   * version 是 string（入口转 number）；visibility 后端只有 public/private，与域枚举语义不对应（不猜）；
   * 没有 content，只有 contentRef 且无接口取回子树。
   */
  export interface PgComponent {
    id: number | string;
    code: string;
    name: string;
    moduleId: number | string;
    description: string;
    status: number;
    version: string;
    visibility: string;
    contentRef: string;
    author: string;
    createdAt: string;
    updatedAt: string;
  }

  /**
   * status / visibility / includeContent 后端都不认（GenericListDTO 只有 page/pageSize/keyword/moduleId）；
   * 又因 status 映射未知，无法在入口补筛。
   */
  export interface ListQuery {
    keyword?: string;
    page: number;
    pageSize: number;
    moduleId?: string;
    status?: string;
    visibility?: string;
    includeContent?: number;
  }

  /**
   * 写方向：/components 与 /update 都收整个实体（无 *UpdateDTO）；域独有字段原样送
   * （后端严格校验会回 1001），用索引签名兜住。
   */
  export interface WriteBody extends Partial<Omit<PgComponent, 'status' | 'version'>> {
    id?: string;
    status?: number | string;
    version?: string | number;
    [extraDomainField: string]: unknown;
  }
}

/**
 * 入口收敛：version string → number（否则数值比较变字符串拼接）、id/moduleId → string（比较需同型）；
 * status/visibility 映射未知，原样透传不猜。
 */
function toComponentItem(component: ComponentApi.PgComponent): ComponentAsset {
  return {
    ...component,
    id: toStringId(component.id),
    moduleId: toStringId(component.moduleId),
    version: toNumber(component.version),
    // 两组枚举语义不对应，不猜映射
    visibility: component.visibility as unknown as ComponentAsset['visibility'],
    status: component.status as unknown as ComponentStatus,
  };
}

export async function getComponentListApi(params: ComponentApi.ListQuery): Promise<ComponentListResult> {
  const page = await requestClient.post<WirePage<ComponentApi.PgComponent>>('/components/list', params);
  const { list, total } = withTotal(page);
  return { list: list.map(toComponentItem), total };
}

export async function getComponentDetailApi(id: string): Promise<ComponentAsset | null> {
  const component = await requestClient.get<ComponentApi.PgComponent | null>('/components/detail', { params: { id } });
  return component ? toComponentItem(component) : null;
}

export async function createComponentApi(data: Partial<ComponentAsset>): Promise<ComponentAsset> {
  const body: ComponentApi.WriteBody = data;
  return toComponentItem(await requestClient.post<ComponentApi.PgComponent>('/components', body));
}

export async function updateComponentApi(id: string, partial: Partial<ComponentAsset>): Promise<ComponentAsset> {
  const body: ComponentApi.WriteBody = { ...partial, id };
  return toComponentItem(await requestClient.post<ComponentApi.PgComponent>('/components/update', body));
}

/**
 * 状态机动作走 update，publish 时 version+1。送的是前端枚举字符串而 PG status 是 integer，
 * 后端如何处理未实测（与 PgComponent 注释同一待确认问题）。
 */
export async function updateComponentStatusApi(id: string, status: ComponentStatus): Promise<ComponentAsset> {
  const body: ComponentApi.WriteBody = { id, status };
  return toComponentItem(await requestClient.post<ComponentApi.PgComponent>('/components/update', body));
}

export async function deleteComponentApi(id: string): Promise<void> {
  await requestClient.post('/components/delete', { id });
}

export type { ComponentStatus };
