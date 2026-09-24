import type { ApiResponse, ListResult, LogItem } from '@free-code/types';
import { post } from './request';

/** 日志列表（关键字/动作筛选 + 分页） */
export async function getLogList(params: { keyword?: string; action?: string; page: number; pageSize: number }): Promise<ApiResponse<ListResult<LogItem>>> {
  return post<ListResult<LogItem>>('/logs/list', params);
}
