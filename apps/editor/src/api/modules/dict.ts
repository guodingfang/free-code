import type { ApiResponse, DictItem, DictListResult } from '@free-code/types';
import { post } from './request';
import { toStringId } from './normalize';

/**
 * 编辑器侧字典列表（供属性面板「字典」绑定来源选择 dictType）。
 * 按模块作用域过滤：传 moduleId 返回该模块 + 全局；空返回全部。
 *
 * 入口适配一处：`PgDict.id` / `moduleId` 后端是 integer，前端类型是 string ——
 * 属性面板拿 `dict.moduleId` 与页面/模块的 moduleId 比较，两侧必须同型。
 */

function normalizeDict(dictItem: DictItem): DictItem {
  const raw: { id?: unknown; moduleId?: unknown } = dictItem;
  return {
    ...dictItem,
    id: toStringId(raw.id),
    moduleId: raw.moduleId === null || raw.moduleId === undefined ? null : toStringId(raw.moduleId),
  };
}

export async function getDictList(moduleId?: string | null): Promise<ApiResponse<DictListResult>> {
  const response = await post<DictListResult>('/dicts/list', {
    moduleId: moduleId || '',
    page: 1,
    pageSize: 200,
  });
  if (response.code !== 0 || !response.data || !Array.isArray(response.data.list)) {
    return { ...response, data: { list: [], total: 0 } };
  }
  return { ...response, data: { ...response.data, list: response.data.list.map(normalizeDict) } };
}
