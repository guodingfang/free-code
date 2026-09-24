import type { ApiResponse, ListQuery, StyleSet, StyleSetListResult } from '@free-code/types';
import { post } from './request';

export type StyleSetListQuery = ListQuery & { status?: string };

/** 样式集列表（关键字/状态 + 分页） */
export async function getStyleSetList(params: StyleSetListQuery): Promise<ApiResponse<StyleSetListResult>> {
  return post<StyleSetListResult>('/styleSets/list', params);
}

export async function getStyleSetDetail(id: string): Promise<ApiResponse<StyleSet>> {
  return post<StyleSet>('/styleSets/detail', { id });
}

export async function createStyleSet(data: {
  code: string;
  name: string;
  description?: string;
  status?: StyleSet['status'];
  tokens?: Record<string, string>;
}): Promise<ApiResponse<StyleSet>> {
  return post<StyleSet>('/styleSets', data);
}

export async function updateStyleSet(
  id: string,
  partial: Partial<Pick<StyleSet, 'code' | 'name' | 'description' | 'status' | 'tokens'>>,
): Promise<ApiResponse<StyleSet>> {
  return post<StyleSet>('/styleSets/update', { id, ...partial });
}

export async function deleteStyleSet(id: string): Promise<ApiResponse<null>> {
  return post<null>('/styleSets/delete', { id });
}
