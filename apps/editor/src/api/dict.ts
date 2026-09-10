import type { ApiResponse, DictListResult } from '@free-code/types';
import { post } from './request';

/**
 * 编辑器侧字典列表（供属性面板「字典」绑定来源选择 dictType）。
 * 按模块作用域过滤：传 moduleId 返回该模块 + 全局；空返回全部。
 */
export async function getDictList(moduleId?: string | null): Promise<ApiResponse<DictListResult>> {
  return post<DictListResult>('/dicts/list', { moduleId: moduleId || '', page: 1, pageSize: 200 });
}
