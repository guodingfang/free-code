import type { ApiResponse, StyleSet } from '@free-code/types';
import { post } from './request';

/** 获取模块关联的样式集列表 */
export async function getStyleSetsByModule(moduleId: string): Promise<ApiResponse<StyleSet[]>> {
  return post<StyleSet[]>('/styleSets/list', { moduleId });
}

/** 获取单个样式集详情 */
export async function getStyleSet(id: string): Promise<ApiResponse<StyleSet>> {
  return post<StyleSet>('/styleSets/detail', { id });
}
