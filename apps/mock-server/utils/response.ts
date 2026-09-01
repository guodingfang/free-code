import type { ApiResponse } from '@free-code/types';

/** 成功响应包络 */
export function ok<T>(data: T, message = 'success'): ApiResponse<T> {
  return { code: 0, data, message };
}

/** 失败响应包络（any 以便赋值给任何 ApiResponse<T>） */
export function fail(message: string, code = 1): ApiResponse<any> {
  return { code, data: null, message };
}
