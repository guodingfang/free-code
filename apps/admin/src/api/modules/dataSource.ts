import type { ApiContract, DataSource, DataSourceListResult } from '@free-code/types';
import { requestClient } from '@/api/request';
import type { WirePage } from '../normalize';
import { toEnabledStatus, toEnabledStatusCode, toStringArray, toStringId, toStringIds, withTotal } from '../normalize';

export namespace DataSourceApi {
  /**
   * 后端 PgDataSource：id/moduleIds 为 integer（前端转 string）；status 收 integer 与 'enabled' 两种；sourceType 无 enum，原样透传。
   * 后端没有 autoLoad/baseApi/timeout 等域类型字段。
   */
  export interface PgDataSource {
    id: number | string;
    code: string;
    name: string;
    moduleIds: Array<number | string> | null;
    description: string;
    sourceType: string;
    status: number;
    /** 后端不透明 JSON；仅 detail 返回，list 不返回 */
    contract?: ApiContract | null;
    createdAt: string;
    updatedAt: string;
  }

  /** moduleIds 为空即不按模块过滤；status 后端不认（GenericListDTO 只有 page/pageSize/keyword/moduleIds），服务端分页下也不做客户端补筛。 */
  export interface ListQuery {
    keyword?: string;
    page: number;
    pageSize: number;
    moduleIds?: string[];
    status?: string;
  }

  /** 写方向：/dataSources 与 /update 都收整个实体（无 *UpdateDTO），域独有字段后端会忽略，故用索引签名兜住。 */
  export interface WriteBody extends Partial<Omit<PgDataSource, 'status' | 'id'>> {
    id?: string;
    status?: number | string;
    [extraDomainField: string]: unknown;
  }
}

/**
 * 入口收敛：id/moduleIds → string（跨实体比较需同型）、status 归一；autoLoad 显式 false（ElSwitch 拿到非布尔值会挂载时 emit change）。
 */
function toDataSourceItem(source: DataSourceApi.PgDataSource): DataSource {
  const rawStatus: unknown = source.status;
  return {
    ...source,
    id: toStringId(source.id),
    moduleIds: toStringArray(source.moduleIds),
    status: toEnabledStatus(rawStatus),
    sourceType: source.sourceType as unknown as DataSource['sourceType'],
    autoLoad: false,
  };
}

export async function getDataSourceListApi(params: DataSourceApi.ListQuery): Promise<DataSourceListResult> {
  const { moduleIds, ...rest } = params;
  const page = await requestClient.post<WirePage<DataSourceApi.PgDataSource>>('/dataSources/list', {
    ...rest,
    // 空数组表示不加模块条件，故不送该键
    ...(moduleIds?.length ? { moduleIds: toStringIds(moduleIds) } : {}),
  });
  const { list, total } = withTotal(page);
  return { list: list.map(toDataSourceItem), total };
}

export async function getDataSourceDetailApi(id: string): Promise<DataSource | null> {
  const source = await requestClient.get<DataSourceApi.PgDataSource | null>('/dataSources/detail', { params: { id } });
  return source ? toDataSourceItem(source) : null;
}

export async function createDataSourceApi(data: Partial<DataSource>): Promise<DataSource> {
  const { status, moduleIds, ...rest } = data;
  const body: DataSourceApi.WriteBody = {
    ...rest,
    // 写方向按字符串原样送，int64 转 number 会丢精度（见 toStringIds）
    ...(moduleIds === undefined ? {} : { moduleIds: toStringIds(moduleIds) }),
    ...(status === undefined ? {} : { status: toEnabledStatusCode(status) }),
  };
  return toDataSourceItem(await requestClient.post<DataSourceApi.PgDataSource>('/dataSources/create', body));
}

export async function updateDataSourceApi(
  id: string,
  partial: Partial<
    Pick<DataSource, 'code' | 'name' | 'moduleIds' | 'status' | 'description' | 'sourceType' | 'autoLoad'>
  > &
    Omit<Partial<DataSource>, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<DataSource> {
  const { status, moduleIds, ...rest } = partial;
  const body: DataSourceApi.WriteBody = {
    ...rest,
    id,
    // 只送显式给过的字段，局部保存不覆盖未提及字段
    ...(moduleIds === undefined ? {} : { moduleIds: toStringIds(moduleIds) }),
    ...(status ? { status: toEnabledStatusCode(status) } : {}),
  };
  return toDataSourceItem(await requestClient.post<DataSourceApi.PgDataSource>('/dataSources/update', body));
}

export async function deleteDataSourceApi(id: string): Promise<void> {
  await requestClient.post('/dataSources/delete', { id });
}
