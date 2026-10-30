import type { ModuleVariable, ModuleVariableListResult } from '@free-code/types';
import { requestClient } from '@/api/request';
import type { WirePage } from '../normalize';
import { toEnabledStatus, toStringArray, toStringId, toStringIds, withTotal } from '../normalize';

export namespace VariableApi {
  /**
   * 后端 PgVariable 里编辑器用得到的字段：`id` / `moduleIds[]` 是 integer（前端 string），
   * `status` 是 integer（前端 `'enabled' | 'disabled'`）。`valueType` 后端可能多一个 `array`，
   * 规格没给映射表，所以原样透传、不猜（同 component.ts 的 status）。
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
 * 两处规格差异在入口收敛：请求体不接受 status，所以「只要已启用」的筛选挪到这里做；
 * id / moduleIds / status 的 integer→前端类型转换也让跨实体比较两侧同型。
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
 * 指定模块已启用的模块变量（导入后快照为页面变量 name=code）。
 * 变量与模块多对多，单模块查询就是「moduleIds 只含一个元素」；取不到时给空列表。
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
