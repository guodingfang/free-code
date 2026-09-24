import { defineEventHandler, getRouterParam, readBody } from 'h3';
import type { ApiResponse, PageMeta } from '@free-code/types';
import { now, readTable, writeTable } from '../../../utils/db';
import { ok, fail } from '../../../utils/response';
import { writeLog } from '../../../utils/log';

/** 恢复：清空 deletedAt（回收站还原） */
export default defineEventHandler(async (event): Promise<ApiResponse<PageMeta>> => {
  const id = getRouterParam(event, 'id') || '';
  const body = (await readBody(event)) || ({} as { operator?: string });

  const pages = await readTable<PageMeta>('pages');
  const page = pages.find((page) => page.id === id);
  if (!page) return fail('页面不存在');

  page.deletedAt = null;
  page.updatedAt = now();
  await writeTable('pages', pages);

  await writeLog({ operator: body.operator || page.author, action: 'RESTORE_PAGE', actionLabel: '恢复页面', targetType: 'page', targetId: id, detail: page.name });
  return ok<PageMeta>(page);
});
