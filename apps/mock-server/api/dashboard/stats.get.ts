import { defineEventHandler, getQuery } from 'h3';
import type { ApiResponse, DashboardStats, PageMeta, TemplateItem, UserItem } from '@free-code/types';
import { readTable } from '../../utils/db';
import { ok } from '../../utils/response';

/** GET /api/dashboard/stats 统计卡片 */
export default defineEventHandler(async (event): Promise<ApiResponse<DashboardStats>> => {
  const query = getQuery(event) as { days?: string };
  const [pages, users, templates, visits] = await Promise.all([
    readTable<PageMeta>('pages'),
    readTable<UserItem>('users'),
    readTable<TemplateItem>('templates'),
    readTable<{ date: string; visits: number }>('visits'),
  ]);
  const days = Number(query.days || 7);
  const startIndex = Math.max(0, visits.length - days);
  const recentVisits = visits.slice(startIndex);
  const today = visits[visits.length - 1]?.visits || 0;
  const stats: DashboardStats = {
    totalPages: pages.filter((page) => !page.deletedAt).length,
    publishedPages: pages.filter((page) => page.status === 'published' && !page.deletedAt).length,
    offlinePages: pages.filter((page) => page.status === 'offline' && !page.deletedAt).length,
    draftPages: pages.filter((page) => page.status === 'draft' && !page.deletedAt).length,
    totalUsers: users.length,
    totalTemplates: templates.length,
    totalVisits: recentVisits.reduce((sum, visit) => sum + visit.visits, 0),
    todayVisits: today,
  };
  return ok<DashboardStats>(stats);
});
