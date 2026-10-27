import type { ModuleVariable, ModuleVariableListResult } from '@free-code/types';
import { requestClient } from '@/api/request';
import type { WirePage } from '../normalize';
import { toEnabledStatus, toStringArray, toStringId, toStringIds, withTotal } from '../normalize';

export namespace VariableApi {
  /**
   * 后端 PgVariable（快照 #/components/schemas/PgVariable）里编辑器用得到的字段。三处要点：
   *
   *  1. `id` 与 `moduleIds[]` 的元素都是 **integer**，前端是 string / string[]（跨实体比较要求两侧同型）；
   *  2. `status` 是 integer，前端是 `'enabled' | 'disabled'`；
   *  3. `valueType` 是裸 string —— **后端可能多一个 `array`**，而域类型只有四态
   *     （string / number / boolean / object）且规格没给对应表，所以**不猜**，原样透传
   *     （与 `api/modules/component.ts` 的 status 同一处理原则：只在规格写明了映射时才转）。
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
 * 两处规格差异，在入口收敛：
 *
 *  1. `POST /variables/list` 的请求体只有 page/pageSize/keyword/moduleIds ——
 *     这里传的 `status: 'enabled'` 后端**收不到也不认**。而本函数的存在意义就是「只要已启用的」，
 *     所以筛选挪到入口做（调用方不看 status）。
 *  2. `PgVariable` 的 id / moduleIds / status 都是 integer，前端类型是 string / string[] / `'enabled' | 'disabled'`。
 *     跨实体比较（`modules.some((module) => module.id === moduleId)`）要求两侧同型。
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
 *
 * 变量与模块是多对多，单模块查询就是「moduleIds 只含一个元素」。
 * `total` 用筛后的条数（今天就是 `list.length`）。取不到时给空列表
 * （今天 `code !== 0 → { list: [], total: 0 }` 同款）。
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
