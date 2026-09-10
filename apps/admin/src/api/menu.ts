import type { ApiResponse, MenuItem } from '@free-code/types';
import { post } from './request';

export async function getMenuList(): Promise<ApiResponse<MenuItem[]>> {
  return post<MenuItem[]>('/menus/list', {});
}

export async function createMenu(data: Omit<MenuItem, 'id' | 'createdAt' | 'updatedAt'>): Promise<ApiResponse<MenuItem>> {
  return post<MenuItem>('/menus', data);
}

export async function updateMenu(id: string, partial: Partial<MenuItem>): Promise<ApiResponse<MenuItem>> {
  return post<MenuItem>('/menus/update', { id, ...partial });
}

export async function deleteMenu(id: string): Promise<ApiResponse<null>> {
  return post<null>('/menus/delete', { id });
}
