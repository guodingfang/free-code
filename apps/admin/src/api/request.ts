import HttpClient from '@free-code/utils/axios';
import type { ApiResponse } from '@free-code/types';

/**
 * HTTP 请求辅助：把 axios 响应解包成 ApiResponse<T>。
 * 底层 HttpClient baseURL = `/api`，自动带 Bearer token；
 * 由 admin vite proxy 转发到后端网关。
 * 正式后端契约仅允许 GET / POST。
 */

export async function get<T>(url: string, params?: Record<string, any>): Promise<ApiResponse<T>> {
  const response = await HttpClient.get<ApiResponse<T>>(url, { params });
  return response.data;
}

export async function post<T>(url: string, data?: unknown): Promise<ApiResponse<T>> {
  const response = await HttpClient.post<ApiResponse<T>>(url, data);
  return response.data;
}
