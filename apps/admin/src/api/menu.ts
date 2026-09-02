import type { ApiResponse, MenuItem } from '@free-code/types';
import { del, get, post, put } from './request';

export async function getMenuList(): Promise<ApiResponse<MenuItem[]>> {
  return get<MenuItem[]>('/menus');
}

export async function createMenu(data: Omit<MenuItem, 'id' | 'createdAt' | 'updatedAt'>): Promise<ApiResponse<MenuItem>> {
  return post<MenuItem>('/menus', data);
}

export async function updateMenu(id: string, partial: Partial<MenuItem>): Promise<ApiResponse<MenuItem>> {
  return put<MenuItem>(`/menus/${id}`, partial);
}

export async function deleteMenu(id: string): Promise<ApiResponse<null>> {
  return del<null>(`/menus/${id}`);
}
