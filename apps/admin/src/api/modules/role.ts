import type { ApiResponse, RoleItem } from '@free-code/types';
import { post } from './request';

export async function getRoleList(): Promise<ApiResponse<RoleItem[]>> {
  return post<RoleItem[]>('/roles/list', {});
}

export async function createRole(data: { code: string; name: string; description?: string; menuCodes: string[] }): Promise<ApiResponse<RoleItem>> {
  return post<RoleItem>('/roles', data);
}

export async function updateRole(
  id: string,
  partial: Partial<Pick<RoleItem, 'code' | 'name' | 'description' | 'menuCodes'>>,
): Promise<ApiResponse<RoleItem>> {
  return post<RoleItem>('/roles/update', { id, ...partial });
}

export async function deleteRole(id: string): Promise<ApiResponse<null>> {
  return post<null>('/roles/delete', { id });
}
