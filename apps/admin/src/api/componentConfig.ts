import type { ApiResponse, ComponentConfigItem } from '@free-code/types';
import { del, get, post, put } from './request';

export async function getComponentConfigList(params?: {
  source?: string;
  groupName?: string;
  disabled?: string;
}): Promise<ApiResponse<ComponentConfigItem[]>> {
  return get<ComponentConfigItem[]>('/component-configs', params);
}

export async function getComponentConfigDetail(id: string): Promise<ApiResponse<ComponentConfigItem>> {
  return get<ComponentConfigItem>(`/component-configs/${id}`);
}

export async function createComponentConfig(data: Partial<ComponentConfigItem>): Promise<ApiResponse<ComponentConfigItem>> {
  return post<ComponentConfigItem>('/component-configs', data);
}

export async function updateComponentConfig(
  id: string,
  partial: Partial<ComponentConfigItem>,
): Promise<ApiResponse<ComponentConfigItem>> {
  return put<ComponentConfigItem>(`/component-configs/${id}`, partial);
}

export async function deleteComponentConfig(id: string): Promise<ApiResponse<null>> {
  return del<null>(`/component-configs/${id}`);
}
