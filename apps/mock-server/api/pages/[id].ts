import { defineEventHandler, getQuery, getRouterParam, readBody } from 'h3';
import type { ApiResponse, PageMeta, PageSchema, PageVersionRecord } from '@free-code/types';
import { now, readTable, writeTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import { writeLog } from '../../utils/log';

export default defineEventHandler(async (event): Promise<ApiResponse<unknown>> => {
  const method = event.method;
  const id = getRouterParam(event, 'id') || '';
  const pages = await readTable<PageMeta>('pages');
  const page = pages.find((page) => page.id === id);
  if (!page) return fail('页面不存在');

  // GET /api/pages/:id 取工作副本 schema
  if (method === 'GET') {
    const schemas = await readTable<{ pageId: string; schema: PageSchema }>('page_schemas');
    const row = schemas.find((row) => row.pageId === id);
    if (!row) return fail('页面数据不存在');
    return ok<PageSchema>(row.schema);
  }

  // PUT /api/pages/:id 保存工作副本（editor 顶栏「保存」，不记版本）
  if (method === 'PUT') {
    const body = (await readBody(event)) as { schema: PageSchema; operator?: string };
    if (!body.schema) return fail('缺少 schema');
    const schemas = await readTable<{ pageId: string; schema: PageSchema }>('page_schemas');
    const row = schemas.find((row) => row.pageId === id);
    if (!row) return fail('页面数据不存在');
    row.schema = body.schema;
    await writeTable('page_schemas', schemas);
    page.name = body.schema.pageName || page.name;
    page.updatedAt = now();
    await writeTable('pages', pages);
    await writeLog({ operator: body.operator || page.author, action: 'SAVE_PAGE', actionLabel: '保存页面', targetType: 'page', targetId: id, detail: page.name });
    return ok<PageMeta>(page);
  }

  // DELETE /api/pages/:id 删除：?permanent=1 硬删（连带 schemas/versions），否则软删进回收站
  if (method === 'DELETE') {
    const query = getQuery(event) as { permanent?: string };
    const body = (await readBody(event).catch(() => ({}))) as { operator?: string };
    const operator = body.operator || page.author;
    const permanent = query.permanent === 'true' || query.permanent === '1';
    if (permanent) {
      await writeTable('pages', pages.filter((page) => page.id !== id));
      await writeTable(
        'page_schemas',
        (await readTable<{ pageId: string; schema: PageSchema }>('page_schemas')).filter((row) => row.pageId !== id),
      );
      await writeTable(
        'page_versions',
        (await readTable<PageVersionRecord>('page_versions')).filter((version) => version.pageId !== id),
      );
      await writeLog({ operator, action: 'HARD_DELETE_PAGE', actionLabel: '彻底删除页面', targetType: 'page', targetId: id, detail: page.name });
    } else {
      page.deletedAt = now();
      await writeTable('pages', pages);
      await writeLog({ operator, action: 'DELETE_PAGE', actionLabel: '删除页面', targetType: 'page', targetId: id, detail: page.name });
    }
    return ok<null>(null);
  }

  return fail('不支持的请求方法');
});
