import type { ApiResponse, StyleSet } from '@free-code/types';
import { post } from './request';

/**
 * 按 id 顺序逐条取样式集，返回 StyleSet[]（保持输入顺序，供后者覆盖合并 token）。
 * 对齐 docs §4.8：样式集详情走 POST /styleSets/detail，body { id }。
 * 单个 id 不存在（如已被软删）时静默跳过。
 */
export async function getStyleSets(ids: string[]): Promise<ApiResponse<StyleSet[]>> {
  const data: StyleSet[] = [];
  for (const id of ids) {
    const response = await post<StyleSet | null>('/styleSets/detail', { id });
    if (response.code === 0 && response.data) data.push(response.data);
  }
  return { code: 0, data, message: '' };
}
