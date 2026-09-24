import { defineEventHandler, getQuery, readBody } from 'h3';
import type { ApiResponse, ModuleItem, ModuleListResult, ModuleStatus } from '@free-code/types';
import { genId, now, readTable, writeTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import { writeLog } from '../../utils/log';

export default defineEventHandler(async (event): Promise<ApiResponse<unknown>> => {
  const method = event.method;

  // GET /api/modules 列表（关键字/状态 + 分页）
  if (method === 'GET') {
    const query = getQuery(event) as { page?: string; pageSize?: string; keyword?: string; status?: string };
    let list = await readTable<ModuleItem>('modules');
    if (query.keyword) {
      const keyword = query.keyword.trim();
      list = list.filter(
        (module) =>
          module.name.includes(keyword) ||
          module.code.includes(keyword) ||
          (module.description || '').includes(keyword),
      );
    }
    if (query.status) list = list.filter((module) => module.status === (query.status as ModuleStatus));
    list = list.slice().sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
    const total = list.length;
    const page = Number(query.page || 1);
    const pageSize = Number(query.pageSize || 10);
    const start = (page - 1) * pageSize;
    return ok<ModuleListResult>({ list: list.slice(start, start + pageSize), total });
  }

  // POST /api/modules 创建模块
  if (method === 'POST') {
    const body = (await readBody(event)) as Partial<ModuleItem> & { operator?: string };
    if (!body.code || !body.name) return fail('缺少 code 或 name');
    const modules = await readTable<ModuleItem>('modules');
    if (modules.some((module) => module.code === body.code)) return fail('模块编码已存在');
    const timestamp = now();
    const module: ModuleItem = {
      id: genId('mod'),
      code: body.code,
      name: body.name,
      description: body.description || '',
      status: body.status || 'enabled',
      leader: body.leader,
      icon: body.icon,
      envs: body.envs || {},
      styleSetIds: body.styleSetIds || [],
      defaultDictScopes: body.defaultDictScopes || [],
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    modules.push(module);
    await writeTable('modules', modules);
    await writeLog({ operator: body.operator || 'admin', action: 'CREATE_MODULE', actionLabel: '创建模块', targetType: 'module', targetId: module.id, detail: module.name });
    return ok<ModuleItem>(module);
  }

  return ok(null);
});
