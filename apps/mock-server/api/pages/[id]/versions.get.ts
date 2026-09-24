import { defineEventHandler, getRouterParam } from 'h3';
import type { ApiResponse, PageVersionRecord } from '@free-code/types';
import { readTable } from '../../../utils/db';
import { ok } from '../../../utils/response';

/** GET /api/pages/:id/versions 版本历史（新→旧） */
export default defineEventHandler(async (event): Promise<ApiResponse<PageVersionRecord[]>> => {
  const id = getRouterParam(event, 'id') || '';
  const versions = await readTable<PageVersionRecord>('page_versions');
  return ok<PageVersionRecord[]>(
    versions.filter((version) => version.pageId === id).sort((left, right) => right.version - left.version),
  );
});
