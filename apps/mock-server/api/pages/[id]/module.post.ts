import { defineEventHandler, getRouterParam, readBody } from 'h3';
import type { ApiResponse, PageMeta, PageSchema } from '@free-code/types';
import { now, readTable, writeTable } from '../../../utils/db';
import { ok, fail } from '../../../utils/response';
import { writeLog } from '../../../utils/log';

/** POST /api/pages/:id/module 设置页面归属模块（同步写 meta + schema） */
export default defineEventHandler(async (event): Promise<ApiResponse<unknown>> => {
  const id = getRouterParam(event, 'id') || '';
  const body = (await readBody(event)) as { moduleId?: string | null; operator?: string };

  const pages = await readTable<PageMeta>('pages');
  const page = pages.find((page) => page.id === id);
  if (!page) return fail('页面不存在');

  const moduleId = body.moduleId ?? null;
  page.moduleId = moduleId;
  page.updatedAt = now();
  await writeTable('pages', pages);

  const schemas = await readTable<{ pageId: string; schema: PageSchema }>('page_schemas');
  const row = schemas.find((row) => row.pageId === id);
  if (row) {
    row.schema.moduleId = moduleId;
    await writeTable('page_schemas', schemas);
  }

  await writeLog({
    operator: body.operator || page.author,
    action: 'UPDATE_PAGE_MODULE',
    actionLabel: '设置页面模块',
    targetType: 'page',
    targetId: id,
    detail: moduleId || '未关联',
  });
  return ok<PageMeta>(page);
});
