import type { ApiResponse, ModuleVariableListResult } from '@free-code/types';
import { post } from './request';

/** 指定模块已启用的模块变量（editor 侧仅消费 enabled，导入后快照为页面变量 name=code） */
export async function getModuleVariables(moduleId: string): Promise<ApiResponse<ModuleVariableListResult>> {
  return post<ModuleVariableListResult>('/variables/list', { moduleId, status: 'enabled', page: 1, pageSize: 100 });
}
