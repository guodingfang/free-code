import type { ModuleVariable, ModuleVariableListResult } from '@free-code/types';
import { requestClient } from '@/api/request';
import type { WirePage } from '../normalize';
import { toEnabledStatus, toEnabledStatusCode, toStringArray, toStringId, toStringIds, withTotal } from '../normalize';

export namespace VariableApi {
  /**
   * 后端 PgVariable。`id` / `moduleIds[]` 是 integer，前端是 string；`status` 是 integer。
   * `valueType` 后端可能多一个 `array`，规格没给映射**不猜**，原样透传
   * （只在规格写明映射时才转，与 api/component.ts 的 status 同一原则）。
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
   * 模块变量列表查询。`moduleIds` 是多选筛选（空 = 不过滤，非空 = 命中任一）。
   * ⚠️ `status` / `valueType` 后端不认（请求体只有 page/pageSize/keyword/moduleIds），
   * 传了会被静默忽略；也不做客户端补筛，分页接口只筛当页更误导。
   */
  export interface ListQuery {
    keyword?: string;
    page: number;
    pageSize: number;
    moduleIds?: string[];
    valueType?: string;
    status?: string;
  }

  /**
   * 写方向 body：`POST /variables` 收整个实体（无 *CreateDTO），`moduleIds` 必填
   * （模块变量没有「全局」档）。域对象里后端没有的字段用索引签名原样送出。
   */
  export interface WriteBody extends Partial<Omit<PgVariable, 'status' | 'id'>> {
    id?: string;
    status?: number;
    [extraDomainField: string]: unknown;
  }
}

/**
 * PgVariable → 域类型 ModuleVariable，在本文件（数据入口）收敛（理由同 `api/dataSource.ts`）：
 * id / moduleIds 转 string、status 转 `'enabled' | 'disabled'`、valueType 原样透传（见 `PgVariable` 第 3 条）。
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
  return toVariableItem(await requestClient.post<VariableApi.PgVariable>('/variables', body));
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
