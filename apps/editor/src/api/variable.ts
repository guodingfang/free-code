import type { ApiResponse, ModuleVariable, ModuleVariableListResult } from '@free-code/types';
import { post } from './request';
import { toEnabledStatus, toStringId } from './normalize';

/**
 * 两处规格差异，在入口收敛：
 *
 *  1. `POST /variables/list` 的请求体只有 page/pageSize/keyword/moduleId ——
 *     这里传的 `status: 'enabled'` 后端**收不到也不认**。而本函数的存在意义就是「只要已启用的」，
 *     所以筛选挪到入口做（调用方不看 status）。
 *  2. `PgVariable` 的 id / moduleId / status 都是 integer，前端类型是 string / `'enabled' | 'disabled'`。
 *     跨实体比较（`modules.some((module) => module.id === moduleId)`）要求两侧同型。
 */

function normalizeVariable(moduleVariable: ModuleVariable): ModuleVariable {
  const raw: { status?: unknown; moduleId?: unknown } = moduleVariable;
  return {
    ...moduleVariable,
    id: toStringId(moduleVariable.id),
    moduleId: toStringId(raw.moduleId),
    status: toEnabledStatus(raw.status),
  };
}

/** 指定模块已启用的模块变量（导入后快照为页面变量 name=code） */
export async function getModuleVariables(moduleId: string): Promise<ApiResponse<ModuleVariableListResult>> {
  const response = await post<ModuleVariableListResult>('/variables/list', { moduleId, page: 1, pageSize: 100 });
  if (response.code !== 0 || !response.data || !Array.isArray(response.data.list)) {
    return { ...response, data: { list: [], total: 0 } };
  }
  const list = response.data.list
    .map(normalizeVariable)
    .filter((moduleVariable) => moduleVariable.status === 'enabled');
  return { ...response, data: { list, total: list.length } };
}
