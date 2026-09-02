import type { ApiResponse, DictEntry, DictItem, DictListResult, ListQuery } from '@free-code/types';
import { del, get, post, put } from './request';

export type DictListQuery = ListQuery & { moduleId?: string };

/** 字典列表（关键字/模块 + 分页；moduleId 空=全局，'all'=全部） */
export async function getDictList(params: DictListQuery): Promise<ApiResponse<DictListResult>> {
  return get<DictListResult>('/dicts', params);
}

export async function getDictDetail(id: string): Promise<ApiResponse<DictItem>> {
  return get<DictItem>(`/dicts/${id}`);
}

export async function createDict(data: {
  dictType: string;
  dictTypeName: string;
  moduleId?: string | null;
  items?: DictEntry[];
  remark?: string;
}): Promise<ApiResponse<DictItem>> {
  return post<DictItem>('/dicts', data);
}

export async function updateDict(
  id: string,
  partial: Partial<Pick<DictItem, 'dictType' | 'dictTypeName' | 'moduleId' | 'items' | 'remark'>>,
): Promise<ApiResponse<DictItem>> {
  return put<DictItem>(`/dicts/${id}`, partial);
}

export async function deleteDict(id: string): Promise<ApiResponse<null>> {
  return del<null>(`/dicts/${id}`);
}
