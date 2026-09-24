import { defineEventHandler, getRouterParam, readBody } from 'h3';
import type { ApiResponse, PageMeta } from '@free-code/types';
import { now, readTable, writeTable } from '../../../utils/db';
import { ok, fail } from '../../../utils/response';
import { writeLog } from '../../../utils/log';

/** 下线：status=offline */
export default defineEventHandler(async (event): Promise<ApiResponse<PageMeta>> => {
  const id = getRouterParam(event, 'id') || '';
  const body = (await readBody(event)) || ({} as { operator?: string });

  const pages = await readTable<PageMeta>('pages');
  const page = pages.find((page) => page.id === id);
  if (!page) return fail('页面不存在');

  page.status = 'offline';
  page.updatedAt = now();
  await writeTable('pages', pages);

  await writeLog({ operator: body.operator || page.author, action: 'OFFLINE_PAGE', actionLabel: '下线页面', targetType: 'page', targetId: id, detail: page.name });
  return ok<PageMeta>(page);
});
