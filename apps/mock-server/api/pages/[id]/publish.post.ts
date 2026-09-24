import { defineEventHandler, getRouterParam, readBody } from 'h3';
import type { ApiResponse, PageMeta, PageSchema, PageVersionRecord } from '@free-code/types';
import { genId, now, readTable, writeTable } from '../../../utils/db';
import { ok, fail } from '../../../utils/response';
import { writeLog } from '../../../utils/log';

/** 发布：version+1，当前工作副本写快照，status=published */
export default defineEventHandler(async (event): Promise<ApiResponse<PageMeta>> => {
  const id = getRouterParam(event, 'id') || '';
  const body = (await readBody(event)) || ({} as { operator?: string; remark?: string });

  const pages = await readTable<PageMeta>('pages');
  const page = pages.find((page) => page.id === id);
  if (!page) return fail('页面不存在');

  const schemas = await readTable<{ pageId: string; schema: PageSchema }>('page_schemas');
  const row = schemas.find((row) => row.pageId === id);
  if (!row) return fail('页面数据不存在');

  page.version += 1;
  page.status = 'published';
  page.deletedAt = null;
  page.updatedAt = now();
  await writeTable('pages', pages);

  const versions = await readTable<PageVersionRecord>('page_versions');
  versions.push({
    id: genId('ver'),
    pageId: id,
    version: page.version,
    operator: body.operator || page.author,
    remark: body.remark || `发布 v${page.version}`,
    createdAt: now(),
    schema: JSON.parse(JSON.stringify(row.schema)) as PageSchema,
  });
  await writeTable('page_versions', versions);

  await writeLog({ operator: body.operator || page.author, action: 'PUBLISH_PAGE', actionLabel: '发布页面', targetType: 'page', targetId: id, detail: `${page.name} v${page.version}` });
  return ok<PageMeta>(page);
});
