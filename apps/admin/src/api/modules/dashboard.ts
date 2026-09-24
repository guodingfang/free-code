import { requestClient } from '@/api/request';

export namespace DashboardApi {
  export interface DashboardStats {
    pageCount: number;
    publishedCount: number;
    templateCount: number;
    userCount: number;
    todayVisits: number;
    totalVisits: number;
  }

  export interface VisitTrendPoint {
    date: string;
    visits: number;
  }
}

/** 看板统计卡片 */
export async function getDashboardStatsApi() {
  return requestClient.get<DashboardApi.DashboardStats>('/dashboard/stats');
}

/** 访问趋势 */
export async function getVisitTrendApi(days = 30) {
  return requestClient.get<DashboardApi.VisitTrendPoint[]>('/dashboard/trend', { params: { days } });
}
