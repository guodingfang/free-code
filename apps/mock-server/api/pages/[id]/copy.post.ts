import { defineEventHandler, getRouterParam, readBody } from 'h3';
import type { ApiResponse, PageMeta, PageSchema } from '@free-code/types';
import { genId, now, readTable, writeTable } from '../../../utils/db';
import { ok, fail } from '../../../utils/response';
import { writeLog } from '../../../utils/log';

/** 复制：新 id + 「副本」名，恒 draft，version=1 */
export default defineEventHandler(async (event): Promise<ApiResponse<PageMeta>> => {
  const id = getRouterParam(event, 'id') || '';
  const body = (await readBody(event)) || ({} as { operator?: string });

  const pages = await readTable<PageMeta>('pages');
  const page = pages.find((page) => page.id === id);
  if (!page) return fail('页面不存在');

  const schemas = await readTable<{ pageId: string; schema: PageSchema }>('page_schemas');
  const row = schemas.find((row) => row.pageId === id);
  if (!row) return fail('页面数据不存在');

  const newId = genId('pg');
  const timestamp = now();
  const copy: PageMeta = {
    ...JSON.parse(JSON.stringify(page)) as PageMeta,
    id: newId,
    name: `${page.name} 副本`,
    description: page.description,
    status: 'draft',
    version: 1,
    author: body.operator || page.author,
    createdAt: timestamp,
    updatedAt: timestamp,
    deletedAt: null,
  };
  pages.push(copy);
  await writeTable('pages', pages);

  const newSchema = JSON.parse(JSON.stringify(row.schema)) as PageSchema;
  newSchema.pageId = newId;
  newSchema.pageName = copy.name;
  const newSchemas = await readTable<{ pageId: string; schema: PageSchema }>('page_schemas');
  newSchemas.push({ pageId: newId, schema: newSchema });
  await writeTable('page_schemas', newSchemas);

  await writeLog({ operator: body.operator || page.author, action: 'COPY_PAGE', actionLabel: '复制页面', targetType: 'page', targetId: newId, detail: `${page.name} → ${copy.name}` });
  return ok<PageMeta>(copy);
});
