import type { ApiResponse, PageSchema } from '@free-code/types';
import { get, post } from './request';

/** 读取页面工作副本（管理端 /renderer?pageId=x 预览） */
export async function getPage(pageId: string): Promise<ApiResponse<PageSchema | null>> {
  return get<PageSchema | null>('/pages/detail', { id: pageId });
}

/** 演示页面（无 pageId 时兜底） */
export async function getDemoPage(): Promise<ApiResponse<PageSchema | null>> {
  return get<PageSchema | null>('/demo');
}

/** 记录一次访问（预览计入看板统计） */
export async function trackVisit(): Promise<ApiResponse<null>> {
  return post<null>('/dashboard/visit');
}
