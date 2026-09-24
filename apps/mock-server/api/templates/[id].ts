import { defineEventHandler, getRouterParam, readBody } from 'h3';
import type { ApiResponse, TemplateItem } from '@free-code/types';
import { now, readTable, writeTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import { writeLog } from '../../utils/log';

export default defineEventHandler(async (event): Promise<ApiResponse<unknown>> => {
  const method = event.method;
  const id = getRouterParam(event, 'id') || '';
  const templates = await readTable<TemplateItem>('templates');
  const template = templates.find((template) => template.id === id);
  if (!template) return fail('模板不存在');

  // PUT /api/templates/:id 更新
  if (method === 'PUT') {
    const body = (await readBody(event)) as Partial<Pick<TemplateItem, 'name' | 'description'>>;
    Object.assign(template, body, { updatedAt: now() });
    await writeTable('templates', templates);
    await writeLog({ operator: template.author, action: 'UPDATE_TEMPLATE', actionLabel: '更新模板', targetType: 'template', targetId: id, detail: template.name });
    return ok<TemplateItem>(template);
  }

  // DELETE /api/templates/:id 删除
  if (method === 'DELETE') {
    await writeTable('templates', templates.filter((template) => template.id !== id));
    await writeLog({ operator: template.author, action: 'DELETE_TEMPLATE', actionLabel: '删除模板', targetType: 'template', targetId: id, detail: template.name });
    return ok<null>(null);
  }

  return fail('不支持的请求方法');
});
