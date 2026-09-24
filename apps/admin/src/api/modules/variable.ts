import type { ModuleVariable, ModuleVariableListResult } from '@free-code/types';
import { requestClient } from '@/api/request';
import type { WirePage } from '../normalize';
import { toEnabledStatus, toEnabledStatusCode, toStringId, withTotal } from '../normalize';

export namespace VariableApi {
  /**
   * 后端 PgVariable（快照 #/components/schemas/PgVariable）。三处要点：
   *
   *  1. `id` / `moduleId` 是 **integer**，前端是 string（模块详情页要与 `module.id` 比较）；
   *  2. `status` 是 integer，前端是 `'enabled' | 'disabled'`；
   *  3. `valueType` 是裸 string —— **后端可能多一个 `array`**，而域类型只有四态
   *     （string / number / boolean / object）且规格没给对应表，所以**不猜**，原样透传
   *     （与 `api/component.ts` 的 status 同一处理原则：只在规格写明了映射时才转）。
   */
  export interface PgVariable {
    id: number | string;
    code: string;
    name: string;
    moduleId: number | string;
    valueType: string;
    value: unknown;
    description: string;
    status: number;
    createdAt: string;
    updatedAt: string;
  }

  /**
   * 模块变量列表查询。
   *
   * ⚠️ `status` / `valueType` 这两个查询参数**后端不认**：`POST /variables/list` 的请求体是
   * `GenericListDTO`（只有 page / pageSize / keyword / moduleId），传了会被静默忽略 ——
   * 列表页的状态/值类型筛选当前不起作用，属后端缺口。这里不客户端补筛：
   * 服务端分页的接口只筛当前一页会更误导。详见 `api/dataSource.ts` 的同段说明。
   */
  export interface ListQuery {
    keyword?: string;
    page: number;
    pageSize: number;
    moduleId?: string;
    valueType?: string;
    status?: string;
  }

  /**
   * 写方向 body：`POST /variables` 收的是**整个实体**（没有 *CreateDTO），规格里 `moduleId` 必填
   * （与字典一样，模块变量没有「全局」这一档）。
   *
   * 调用方送的整个域对象里还有后端没有的字段（`ModuleVariable` 的 id/时间戳等），用索引签名兜住，
   * 与既有行为一致地原样送出。
   */
  export interface WriteBody extends Partial<Omit<PgVariable, 'status' | 'id'>> {
    id?: string;
    status?: number;
    [extraDomainField: string]: unknown;
  }
}

/**
 * PgVariable → 域类型 ModuleVariable，在本文件（数据入口）收敛（理由同 `api/dataSource.ts`）：
 * id / moduleId 转 string、status 转 `'enabled' | 'disabled'`、valueType 原样透传（见 `PgVariable` 第 3 条）。
 */
function toVariableItem(moduleVariable: VariableApi.PgVariable): ModuleVariable {
  const rawStatus: unknown = moduleVariable.status;
  return {
    ...moduleVariable,
    id: toStringId(moduleVariable.id),
    moduleId: toStringId(moduleVariable.moduleId),
    status: toEnabledStatus(rawStatus),
    valueType: moduleVariable.valueType as unknown as ModuleVariable['valueType'],
  };
}

/** 模块变量列表（keyword / moduleId 服务端生效；status / valueType 见 ListQuery 说明） */
export async function getVariableListApi(params: VariableApi.ListQuery): Promise<ModuleVariableListResult> {
  const page = await requestClient.post<WirePage<VariableApi.PgVariable>>('/variables/list', params);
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
  const { status, ...rest } = data;
  const body: VariableApi.WriteBody = {
    ...rest,
    // 写方向把前端枚举收成 integer；没给就不送，让后端用默认值（与既有行为一致）
    ...(status === undefined ? {} : { status: toEnabledStatusCode(status) }),
  };
  return toVariableItem(await requestClient.post<VariableApi.PgVariable>('/variables', body));
}

export async function updateVariableApi(id: string, partial: Partial<ModuleVariable>): Promise<ModuleVariable> {
  const { status, ...rest } = partial;
  const body: VariableApi.WriteBody = {
    ...rest,
    id,
    ...(status ? { status: toEnabledStatusCode(status) } : {}),
  };
  return toVariableItem(await requestClient.post<VariableApi.PgVariable>('/variables/update', body));
}

export async function deleteVariableApi(id: string): Promise<void> {
  await requestClient.post('/variables/delete', { id });
}
