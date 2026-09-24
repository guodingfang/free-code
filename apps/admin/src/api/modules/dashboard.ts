import type { ApiResponse, DashboardStats, VisitTrendPoint } from '@free-code/types';
import { get } from './request';

/** 看板统计卡片 */
export async function getDashboardStats(): Promise<ApiResponse<DashboardStats>> {
  return get<DashboardStats>('/dashboard/stats');
}

/** 访问趋势 */
export async function getVisitTrend(days = 30): Promise<ApiResponse<VisitTrendPoint[]>> {
  return get<VisitTrendPoint[]>('/dashboard/trend', { days });
}
