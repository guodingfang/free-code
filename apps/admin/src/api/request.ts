import HttpClient from '@free-code/utils/axios';
import type { ApiResponse } from '@free-code/types';

/**
 * HTTP 请求辅助：把 axios 响应解包成 ApiResponse<T>。
 * 底层 HttpClient baseURL = `/api`，自动带 Bearer token；
 * 由 admin vite proxy 转发到 mock-server（http://localhost:4000）。
 */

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

/** delete 可选带 body（部分 handler 用 readBody 取 operator） */
export async function del<T>(url: string, params?: Record<string, any>, data?: unknown): Promise<ApiResponse<T>> {
  const res = await HttpClient.delete<ApiResponse<T>>(url, { params, data });
  return res.data;
}
