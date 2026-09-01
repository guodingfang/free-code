import { defineEventHandler } from 'h3';
import type { ApiResponse, PageSchema } from '@free-code/types';
import pageData from '../utils/mockPageData';
import { ok } from '../utils/response';

/** GET /api/demo 演示页面（editor/renderer 无 pageId 时的兜底数据） */
export default defineEventHandler(async (): Promise<ApiResponse<PageSchema>> => {
  return ok<PageSchema>(JSON.parse(JSON.stringify(pageData)) as PageSchema);
});
