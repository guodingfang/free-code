import type { ApiResponse, ListQuery, StyleSet, StyleSetListResult } from '@free-code/types';
import { del, get, post, put } from './request';

export type StyleSetListQuery = ListQuery & { status?: string };

/** 样式集列表（关键字/状态 + 分页） */
export async function getStyleSetList(params: StyleSetListQuery): Promise<ApiResponse<StyleSetListResult>> {
  return get<StyleSetListResult>('/styleSets', params);
}

export async function getStyleSetDetail(id: string): Promise<ApiResponse<StyleSet>> {
  return get<StyleSet>(`/styleSets/${id}`);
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
  return put<StyleSet>(`/styleSets/${id}`, partial);
}

export async function deleteStyleSet(id: string): Promise<ApiResponse<null>> {
  return del<null>(`/styleSets/${id}`);
}
