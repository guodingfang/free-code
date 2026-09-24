import HttpClient from '@free-code/utils/axios';
import type { ApiResponse } from '@free-code/types';

/** HTTP 请求辅助（见 apps/admin/src/api/request.ts 说明） */
export async function get<T>(url: string, params?: Record<string, any>): Promise<ApiResponse<T>> {
  const response = await HttpClient.get<ApiResponse<T>>(url, { params });
  return response.data;
}

export async function post<T>(url: string, data?: unknown): Promise<ApiResponse<T>> {
  const response = await HttpClient.post<ApiResponse<T>>(url, data);
  return response.data;
}
