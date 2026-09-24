import type { ApiResponse, ListQuery, ModuleItem, ModuleListResult, ModuleStatus } from '@free-code/types';
import { get, post } from './request';

export type ModuleListQuery = ListQuery & { status?: ModuleStatus | '' };

/** 模块列表（关键字/状态 + 分页） */
export async function getModuleList(params: ModuleListQuery): Promise<ApiResponse<ModuleListResult>> {
  return post<ModuleListResult>('/modules/list', params);
}

export async function getModuleDetail(id: string): Promise<ApiResponse<ModuleItem>> {
  return get<ModuleItem>('/modules/detail', { id });
}

export async function createModule(data: {
  code: string;
  name: string;
  description?: string;
  status?: ModuleStatus;
  leader?: string;
  icon?: string;
}): Promise<ApiResponse<ModuleItem>> {
  return post<ModuleItem>('/modules', data);
}

export async function updateModule(
  id: string,
  partial: Partial<
    Pick<ModuleItem, 'name' | 'description' | 'status' | 'leader' | 'icon' | 'envs' | 'styleSetIds' | 'defaultDictScopes'>
  >,
): Promise<ApiResponse<ModuleItem>> {
  return post<ModuleItem>('/modules/update', { id, ...partial });
}

export async function deleteModule(id: string): Promise<ApiResponse<null>> {
  return post<null>('/modules/delete', { id });
}
