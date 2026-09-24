import { defineEventHandler, getRouterParam, readBody } from 'h3';
import type { ApiResponse, PageMeta, PageSchema, PageVersionRecord } from '@free-code/types';
import { now, readTable, writeTable } from '../../../utils/db';
import { ok, fail } from '../../../utils/response';
import { writeLog } from '../../../utils/log';

/** 回滚：用指定版本快照覆盖工作副本，置 draft */
export default defineEventHandler(async (event): Promise<ApiResponse<PageMeta>> => {
  const id = getRouterParam(event, 'id') || '';
  const body = (await readBody(event)) as { version: number; operator?: string };

  const pages = await readTable<PageMeta>('pages');
  const page = pages.find((page) => page.id === id);
  if (!page) return fail('页面不存在');

  const versions = await readTable<PageVersionRecord>('page_versions');
  const target = versions.find((version) => version.pageId === id && version.version === Number(body.version));
  if (!target) return fail('版本不存在');

  const schemas = await readTable<{ pageId: string; schema: PageSchema }>('page_schemas');
  const row = schemas.find((row) => row.pageId === id);
  if (!row) return fail('页面数据不存在');

  row.schema = JSON.parse(JSON.stringify(target.schema)) as PageSchema;
  await writeTable('page_schemas', schemas);

  page.name = target.schema.pageName;
  page.status = 'draft';
  page.updatedAt = now();
  await writeTable('pages', pages);

  await writeLog({ operator: body.operator || page.author, action: 'ROLLBACK_PAGE', actionLabel: '回滚页面', targetType: 'page', targetId: id, detail: `回滚到 v${target.version}` });
  return ok<PageMeta>(page);
});
