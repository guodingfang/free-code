import { defineEventHandler, getRouterParam, readBody } from 'h3';
import type { ApiResponse, PageSchema, TemplateItem } from '@free-code/types';
import { genId, now, readTable, writeTable } from '../../../utils/db';
import { ok, fail } from '../../../utils/response';
import { writeLog } from '../../../utils/log';

/** 另存为模板：把当前工作副本存为模板 */
export default defineEventHandler(async (event): Promise<ApiResponse<TemplateItem>> => {
  const id = getRouterParam(event, 'id') || '';
  const body = (await readBody(event)) as { name?: string; description?: string; author?: string };

  const schemas = await readTable<{ pageId: string; schema: PageSchema }>('page_schemas');
  const row = schemas.find((row) => row.pageId === id);
  if (!row) return fail('页面数据不存在');

  const templateId = genId('tpl');
  const schema = JSON.parse(JSON.stringify(row.schema)) as PageSchema;
  schema.pageId = templateId;
  schema.pageName = body.name || row.schema.pageName;

  const template: TemplateItem = {
    id: templateId,
    name: body.name || row.schema.pageName,
    description: body.description || '',
    preview_img: row.schema.preview_img || '',
    author: body.author || 'admin',
    createdAt: now(),
    updatedAt: now(),
    schema,
  };
  const templates = await readTable<TemplateItem>('templates');
  templates.push(template);
  await writeTable('templates', templates);

  await writeLog({ operator: body.author || 'admin', action: 'SAVE_AS_TEMPLATE', actionLabel: '另存为模板', targetType: 'template', targetId: templateId, detail: template.name });
  return ok<TemplateItem>(template);
});
