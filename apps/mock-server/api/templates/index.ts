import { defineEventHandler, getQuery, readBody } from 'h3';
import type { ApiResponse, TemplateItem } from '@free-code/types';
import { genId, now, readTable, writeTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import { writeLog } from '../../utils/log';

export default defineEventHandler(async (event): Promise<ApiResponse<unknown>> => {
  const method = event.method;

  // GET /api/templates 列表（关键字 + 分页）
  if (method === 'GET') {
    const query = getQuery(event) as { page?: string; pageSize?: string; keyword?: string };
    let list = await readTable<TemplateItem>('templates');
    if (query.keyword) {
      const keyword = query.keyword.trim();
      list = list.filter(
        (template) => template.name.includes(keyword) || (template.description || '').includes(keyword),
      );
    }
    list = list.slice().sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
    const total = list.length;
    const page = Number(query.page || 1);
    const pageSize = Number(query.pageSize || 10);
    const start = (page - 1) * pageSize;
    return ok<{ list: TemplateItem[]; total: number }>({ list: list.slice(start, start + pageSize), total });
  }

  // POST /api/templates 创建模板
  if (method === 'POST') {
    const body = (await readBody(event)) as { name: string; description?: string; author?: string; schema?: TemplateItem['schema'] };
    if (!body.schema) return fail('缺少 schema');
    const template: TemplateItem = {
      id: genId('tpl'),
      name: body.name,
      description: body.description || '',
      preview_img: body.schema.preview_img || '',
      author: body.author || 'admin',
      createdAt: now(),
      updatedAt: now(),
      schema: body.schema,
    };
    const templates = await readTable<TemplateItem>('templates');
    templates.push(template);
    await writeTable('templates', templates);
    await writeLog({ operator: body.author || 'admin', action: 'CREATE_TEMPLATE', actionLabel: '创建模板', targetType: 'template', targetId: template.id, detail: body.name });
    return ok<TemplateItem>(template);
  }

  return { code: 1, data: null, message: '不支持的请求方法' } as unknown as ApiResponse<null>;
});
