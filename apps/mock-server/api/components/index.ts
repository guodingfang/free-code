import { defineEventHandler, getQuery, readBody } from 'h3';
import type { ApiResponse, ComponentAsset, ComponentListResult } from '@free-code/types';
import { genId, now, readTable, writeTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import { writeLog } from '../../utils/log';

export default defineEventHandler(async (event): Promise<ApiResponse<unknown>> => {
  const method = event.method;

  // GET /api/components 列表（keyword/moduleId/status/visibility + 分页；列表默认不含 content，includeContent=1 时带）
  if (method === 'GET') {
    const query = getQuery(event) as {
      page?: string;
      pageSize?: string;
      keyword?: string;
      moduleId?: string;
      status?: string;
      visibility?: string;
      includeContent?: string;
    };
    let list = await readTable<ComponentAsset>('components');

    if (query.keyword) {
      const kw = query.keyword.trim();
      list = list.filter(
        (c) => c.name.includes(kw) || c.code.includes(kw) || (c.description || '').includes(kw),
      );
    }
    if (query.moduleId) list = list.filter((c) => c.moduleId === query.moduleId);
    if (query.status) list = list.filter((c) => c.status === query.status);
    if (query.visibility) list = list.filter((c) => c.visibility === query.visibility);
    list = list.slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const total = list.length;
    const page = Number(query.page || 1);
    const pageSize = Number(query.pageSize || 10);
    const start = (page - 1) * pageSize;
    const rows = list.slice(start, start + pageSize);
    if (query.includeContent !== '1') rows.forEach((c) => delete c.content);
    return ok<ComponentListResult>({ list: rows, total });
  }

  // POST /api/components 创建（编辑器「存为组合组件」；初始 draft，version=1）
  if (method === 'POST') {
    const body = (await readBody(event)) as Partial<ComponentAsset> & { operator?: string };
    if (!body.code || !body.name || !body.moduleId) return fail('缺少 code、name 或 moduleId');
    if (!body.content) return fail('缺少 content（组合组件内容）');
    const components = await readTable<ComponentAsset>('components');
    if (components.some((c) => c.code === body.code)) return fail('组件编码已存在');
    const { operator, ...rest } = body;
    const t = now();
    const component: ComponentAsset = {
      id: genId('comp'),
      ...rest,
      code: rest.code!,
      name: rest.name!,
      moduleId: rest.moduleId!,
      status: 'draft',
      visibility: rest.visibility || 'module',
      version: 1,
      author: operator || 'admin',
      description: rest.description || '',
      createdAt: t,
      updatedAt: t,
    };
    components.push(component);
    await writeTable('components', components);
    await writeLog({
      operator: operator || 'admin',
      action: 'CREATE_COMPONENT',
      actionLabel: '创建组合组件',
      targetType: 'component',
      targetId: component.id,
      detail: component.name,
    });
    return ok<ComponentAsset>(component);
  }

  return ok(null);
});
