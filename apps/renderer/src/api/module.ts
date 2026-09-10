import type { ApiResponse, ModuleItem } from '@free-code/types';
import { get } from './request';

/** 读取模块详情（含 styleSetIds / envs） */
export async function getModule(id: string): Promise<ApiResponse<ModuleItem>> {
  return get<ModuleItem>('/modules/detail', { id });
}
