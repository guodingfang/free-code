import type { ApiResponse, RoleItem } from '@free-code/types';
import { del, get, post, put } from './request';

export async function getRoleList(): Promise<ApiResponse<RoleItem[]>> {
  return get<RoleItem[]>('/roles');
}

export async function createRole(data: { code: string; name: string; description?: string; menuCodes: string[] }): Promise<ApiResponse<RoleItem>> {
  return post<RoleItem>('/roles', data);
}

export async function updateRole(
  id: string,
  partial: Partial<Pick<RoleItem, 'code' | 'name' | 'description' | 'menuCodes'>>,
): Promise<ApiResponse<RoleItem>> {
  return put<RoleItem>(`/roles/${id}`, partial);
}

export async function deleteRole(id: string): Promise<ApiResponse<null>> {
  return del<null>(`/roles/${id}`);
}
