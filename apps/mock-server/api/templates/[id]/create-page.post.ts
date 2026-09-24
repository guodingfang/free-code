import { defineEventHandler, getRouterParam, readBody } from 'h3';
import type { ApiResponse, PageMeta, PageSchema, TemplateItem } from '@free-code/types';
import { genId, now, readTable, writeTable } from '../../../utils/db';
import { ok, fail } from '../../../utils/response';
import { writeLog } from '../../../utils/log';

/** 用模板创建页面：从模板 schema 派生新页面，恒 draft */
export default defineEventHandler(async (event): Promise<ApiResponse<PageMeta>> => {
  const id = getRouterParam(event, 'id') || '';
  const body = (await readBody(event)) as { name?: string; description?: string; author?: string };

  const templates = await readTable<TemplateItem>('templates');
  const template = templates.find((template) => template.id === id);
  if (!template) return fail('模板不存在');

  const newId = genId('pg');
  const timestamp = now();
  const name = body.name || template.name;
  const meta: PageMeta = {
    id: newId,
    name,
    description: body.description || template.description || '',
    status: 'draft',
    version: 1,
    author: body.author || template.author,
    preview_img: template.preview_img || '',
    createdAt: timestamp,
    updatedAt: timestamp,
    deletedAt: null,
  };
  const pages = await readTable<PageMeta>('pages');
  pages.push(meta);
  await writeTable('pages', pages);

  const schema = JSON.parse(JSON.stringify(template.schema)) as PageSchema;
  schema.pageId = newId;
  schema.pageName = name;
  const schemas = await readTable<{ pageId: string; schema: PageSchema }>('page_schemas');
  schemas.push({ pageId: newId, schema });
  await writeTable('page_schemas', schemas);

  await writeLog({ operator: body.author || template.author, action: 'CREATE_PAGE', actionLabel: '用模板创建页面', targetType: 'page', targetId: newId, detail: `${template.name} → ${name}` });
  return ok<PageMeta>(meta);
});
