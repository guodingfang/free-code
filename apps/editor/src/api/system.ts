import type { ApiResponse, SystemSettings } from '@free-code/types';
import { get } from './request';

/** 获取系统设置（只读，从 admin 端获取） */
export async function getSettings(): Promise<ApiResponse<SystemSettings>> {
  return get<SystemSettings>('/system');
}
