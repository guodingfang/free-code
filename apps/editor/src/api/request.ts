import HttpClient from '@free-code/utils/axios';
import type { ApiResponse } from '@free-code/types';

/** HTTP 请求辅助（见 apps/admin/src/api/request.ts 说明） */
export async function get<T>(url: string, params?: Record<string, any>): Promise<ApiResponse<T>> {
  const res = await HttpClient.get<ApiResponse<T>>(url, { params });
  return res.data;
}

export async function post<T>(url: string, data?: unknown): Promise<ApiResponse<T>> {
  const res = await HttpClient.post<ApiResponse<T>>(url, data);
  return res.data;
}

export async function put<T>(url: string, data?: unknown): Promise<ApiResponse<T>> {
  const res = await HttpClient.put<ApiResponse<T>>(url, data);
  return res.data;
}
