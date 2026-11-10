import type { ModuleVariable, ModuleVariableListResult } from '@free-code/types';
import { requestClient } from '@/api/request';
import type { WirePage } from '../normalize';
import { toEnabledStatus, toStringArray, toStringId, toStringIds, withTotal } from '../normalize';

export namespace VariableApi {
  /**
   * PgVariable：id / moduleIds 是 integer（前端 string），status 是 integer；valueType 原样透传。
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
}

/**
 * 请求体不接受 status，筛选挪到入口做；id / moduleIds / status 在这里转前端类型。
 */
function toModuleVariable(moduleVariable: VariableApi.PgVariable): ModuleVariable {
  const rawStatus: unknown = moduleVariable.status;
  return {
    ...moduleVariable,
    id: toStringId(moduleVariable.id),
    moduleIds: toStringArray(moduleVariable.moduleIds),
    status: toEnabledStatus(rawStatus),
    valueType: moduleVariable.valueType as unknown as ModuleVariable['valueType'],
  };
}

/**
 * 指定模块已启用的变量；取不到给空列表。
 */
export async function getModuleVariablesApi(moduleId: string): Promise<ModuleVariableListResult> {
  const page = await requestClient.post<WirePage<VariableApi.PgVariable> | null>('/variables/list', {
    moduleIds: toStringIds([moduleId]),
    page: 1,
    pageSize: 100,
  });
  const { list } = withTotal(page);
  const enabled = list.map(toModuleVariable).filter((moduleVariable) => moduleVariable.status === 'enabled');
  return { list: enabled, total: enabled.length };
}
