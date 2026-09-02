import type { ApiResponse, ComponentAsset, ComponentStatus, ListQuery } from '@free-code/types';
import { del, get, post, put } from './request';

export type ComponentListQuery = ListQuery & { moduleId?: string; status?: string; visibility?: string };

/** 组合组件列表（列表默认不含 content，includeContent=1 时带） */
export async function getComponentList(params: ComponentListQuery): Promise<ApiResponse<{ list: ComponentAsset[]; total: number }>> {
  return get<{ list: ComponentAsset[]; total: number }>('/components', params);
}

export async function getComponentDetail(id: string): Promise<ApiResponse<ComponentAsset>> {
  return get<ComponentAsset>(`/components/${id}`);
}

export async function createComponent(data: Partial<ComponentAsset>): Promise<ApiResponse<ComponentAsset>> {
  return post<ComponentAsset>('/components', data);
}

export async function updateComponent(id: string, partial: Partial<ComponentAsset>): Promise<ApiResponse<ComponentAsset>> {
  return put<ComponentAsset>(`/components/${id}`, partial);
}

/** 状态机动作（publish / offline / deprecate）：mock 端 PUT 校验合法迁移，publish 时 version+1 */
export async function updateComponentStatus(id: string, status: ComponentStatus): Promise<ApiResponse<ComponentAsset>> {
  return put<ComponentAsset>(`/components/${id}`, { status });
}

export async function deleteComponent(id: string): Promise<ApiResponse<null>> {
  return del<null>(`/components/${id}`);
}

// re-export 状态类型，避免页面各自引用
export type { ComponentStatus };
