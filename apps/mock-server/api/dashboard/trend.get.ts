import { defineEventHandler, getQuery } from 'h3';
import type { ApiResponse, VisitTrendPoint } from '@free-code/types';
import { readTable } from '../../utils/db';
import { ok } from '../../utils/response';

/** GET /api/dashboard/trend?days=30 访问趋势 */
export default defineEventHandler(async (event): Promise<ApiResponse<VisitTrendPoint[]>> => {
  const query = getQuery(event) as { days?: string };
  const days = Math.min(Number(query.days || 30), 90);
  const visits = await readTable<{ date: string; visits: number }>('visits');
  return ok<VisitTrendPoint[]>(visits.slice(-days));
});
