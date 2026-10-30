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

export async function getDashboardStatsApi() {
  return requestClient.get<DashboardApi.DashboardStats>('/dashboard/stats');
}

export async function getVisitTrendApi(days = 30) {
  return requestClient.get<DashboardApi.VisitTrendPoint[]>('/dashboard/trend', { params: { days } });
}
