import type { ApiResponse, DataSource, DataSourceStatus, ListQuery } from '@free-code/types';
import { get, post } from './request';

export type DataSourceListQuery = ListQuery & { moduleId?: string; status?: string };

/** 数据源列表（关键字/模块/状态 + 分页） */
export async function getDataSourceList(params: DataSourceListQuery): Promise<ApiResponse<{ list: DataSource[]; total: number }>> {
  return post<{ list: DataSource[]; total: number }>('/dataSources/list', params);
}

export async function getDataSourceDetail(id: string): Promise<ApiResponse<DataSource>> {
  return get<DataSource>('/dataSources/detail', { id });
}

export async function createDataSource(data: Partial<DataSource>): Promise<ApiResponse<DataSource>> {
  return post<DataSource>('/dataSources', data);
}

export async function updateDataSource(
  id: string,
  partial: Partial<Pick<DataSource, 'code' | 'name' | 'moduleId' | 'status' | 'description' | 'sourceType' | 'autoLoad'>> &
    Omit<Partial<DataSource>, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<ApiResponse<DataSource>> {
  return post<DataSource>('/dataSources/update', { id, ...partial });
}

export async function deleteDataSource(id: string): Promise<ApiResponse<null>> {
  return post<null>('/dataSources/delete', { id });
}

// re-export 状态类型，避免页面各自引用
export type { DataSourceStatus };
