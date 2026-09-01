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
  const startIdx = Math.max(0, visits.length - days);
  const recentVisits = visits.slice(startIdx);
  const today = visits[visits.length - 1]?.visits || 0;
  const stats: DashboardStats = {
    totalPages: pages.filter((p) => !p.deletedAt).length,
    publishedPages: pages.filter((p) => p.status === 'published' && !p.deletedAt).length,
    offlinePages: pages.filter((p) => p.status === 'offline' && !p.deletedAt).length,
    draftPages: pages.filter((p) => p.status === 'draft' && !p.deletedAt).length,
    totalUsers: users.length,
    totalTemplates: templates.length,
    totalVisits: recentVisits.reduce((s, v) => s + v.visits, 0),
    todayVisits: today,
  };
  return ok<DashboardStats>(stats);
});
