import type { ModuleVariable, ModuleVariableListResult } from '@free-code/types';
import { requestClient } from '@/api/request';
import type { WirePage } from '../normalize';
import { toEnabledStatus, toEnabledStatusCode, toStringArray, toStringId, toStringIds, withTotal } from '../normalize';

export namespace VariableApi {
  /**
   * PgVariable：id / moduleIds 是 integer（前端转 string），valueType 的 array 原样透传不猜。
   */
  export interface PgVariable {
    id: number | string;
    code: string;
    name: string;
    /** 归属模块：与模块多对多 */
    moduleIds: Array<number | string> | null;
    valueType: string;
    value: unknown;
    description: string;
    status: number;
    createdAt: string;
    updatedAt: string;
  }

  /**
   * moduleIds 空 = 不过滤；后端不认 status / valueType，分页接口也不做客户端补筛。
   */
  export interface ListQuery {
    keyword?: string;
    page: number;
    pageSize: number;
    moduleIds?: string[];
    valueType?: string;
    status?: string;
  }

  /** 写方向 body：`POST /variables` 收整个实体（无 *CreateDTO），`moduleIds` 必填（模块变量没有「全局」档）；域独有字段用索引签名原样送出。 */
  export interface WriteBody extends Partial<Omit<PgVariable, 'status' | 'id'>> {
    id?: string;
    status?: number;
    [extraDomainField: string]: unknown;
  }
}

/**
 * PgVariable → ModuleVariable 在本文件收敛：id / moduleIds 转 string、status 转枚举。
 */
function toVariableItem(moduleVariable: VariableApi.PgVariable): ModuleVariable {
  const rawStatus: unknown = moduleVariable.status;
  return {
    ...moduleVariable,
    id: toStringId(moduleVariable.id),
    moduleIds: toStringArray(moduleVariable.moduleIds),
    status: toEnabledStatus(rawStatus),
    valueType: moduleVariable.valueType as unknown as ModuleVariable['valueType'],
  };
}

/** 模块变量列表（keyword / moduleIds 服务端生效；status / valueType 见 ListQuery 说明） */
export async function getVariableListApi(params: VariableApi.ListQuery): Promise<ModuleVariableListResult> {
  const { moduleIds, ...rest } = params;
  const page = await requestClient.post<WirePage<VariableApi.PgVariable>>('/variables/list', {
    ...rest,
    // 空数组 = 不加模块条件（不是「只要没有模块的变量」），所以干脆不送这个键
    ...(moduleIds?.length ? { moduleIds: toStringIds(moduleIds) } : {}),
  });
  const { list, total } = withTotal(page);
  return { list: list.map(toVariableItem), total };
}

export async function getVariableDetailApi(id: string): Promise<ModuleVariable | null> {
  const moduleVariable = await requestClient.get<VariableApi.PgVariable | null>('/variables/detail', {
    params: { id },
  });
  return moduleVariable ? toVariableItem(moduleVariable) : null;
}

export async function createVariableApi(data: Partial<ModuleVariable>): Promise<ModuleVariable> {
  const { status, moduleIds, ...rest } = data;
  const body: VariableApi.WriteBody = {
    ...rest,
    // 写方向按字符串原样送（见 `toStringIds`：int64 转 number 会丢精度）
    ...(moduleIds === undefined ? {} : { moduleIds: toStringIds(moduleIds) }),
    // 写方向把前端枚举收成 integer；没给就不送，让后端用默认值（与既有行为一致）
    ...(status === undefined ? {} : { status: toEnabledStatusCode(status) }),
  };
  return toVariableItem(await requestClient.post<VariableApi.PgVariable>('/variables/create', body));
}

export async function updateVariableApi(id: string, partial: Partial<ModuleVariable>): Promise<ModuleVariable> {
  const { status, moduleIds, ...rest } = partial;
  const body: VariableApi.WriteBody = {
    ...rest,
    id,
    // 只送调用方显式给过的字段：局部保存不该把没提的字段一起覆盖掉
    ...(moduleIds === undefined ? {} : { moduleIds: toStringIds(moduleIds) }),
    ...(status ? { status: toEnabledStatusCode(status) } : {}),
  };
  return toVariableItem(await requestClient.post<VariableApi.PgVariable>('/variables/update', body));
}

export async function deleteVariableApi(id: string): Promise<void> {
  await requestClient.post('/variables/delete', { id });
}
