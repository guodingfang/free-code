import type { ApiResponse, ListQuery, ModuleVariable } from '@free-code/types';
import { get, post } from './request';

export type VariableListQuery = ListQuery & { moduleId?: string; valueType?: string; status?: string };

/** 模块变量列表（关键字/模块/值类型/状态 + 分页） */
export async function getVariableList(params: VariableListQuery): Promise<ApiResponse<{ list: ModuleVariable[]; total: number }>> {
  return post<{ list: ModuleVariable[]; total: number }>('/variables/list', params);
}

export async function getVariableDetail(id: string): Promise<ApiResponse<ModuleVariable>> {
  return get<ModuleVariable>('/variables/detail', { id });
}

export async function createVariable(data: Partial<ModuleVariable>): Promise<ApiResponse<ModuleVariable>> {
  return post<ModuleVariable>('/variables', data);
}

export async function updateVariable(id: string, partial: Partial<ModuleVariable>): Promise<ApiResponse<ModuleVariable>> {
  return post<ModuleVariable>('/variables/update', { id, ...partial });
}

export async function deleteVariable(id: string): Promise<ApiResponse<null>> {
  return post<null>('/variables/delete', { id });
}
