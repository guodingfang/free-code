import type { ApiResponse, StyleSetListResult } from '@free-code/types';
import { get } from './request';

/** 按 id 列表取样式集（保持输入顺序，供合并 token） */
export async function getStyleSets(ids: string[]): Promise<ApiResponse<StyleSetListResult>> {
  return get<StyleSetListResult>('/styleSets', { ids: ids.join(',') });
}
