import { defineEventHandler, getRouterParams, readBody } from 'h3';
import type { ApiResponse, ModuleItem } from '@free-code/types';
import { now, readTable, writeTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import { writeLog } from '../../utils/log';

export default defineEventHandler(async (event): Promise<ApiResponse<unknown>> => {
  const { id } = getRouterParams(event);
  const modules = await readTable<ModuleItem>('modules');
  const idx = modules.findIndex((m) => m.id === id);
  if (idx === -1) return fail('模块不存在', 404);

  const method = event.method;

  // GET /api/modules/:id 详情
  if (method === 'GET') {
    return ok<ModuleItem>(modules[idx]);
  }

  // PUT /api/modules/:id 更新
  if (method === 'PUT') {
    const body = (await readBody(event)) as Partial<ModuleItem> & { operator?: string };
    const cur = modules[idx];
    if (body.code && body.code !== cur.code && modules.some((m) => m.code === body.code)) return fail('模块编码已存在');
    const updated: ModuleItem = {
      ...cur,
      ...body,
      id: cur.id,
      code: body.code || cur.code,
      updatedAt: now(),
    };
    modules[idx] = updated;
    await writeTable('modules', modules);
    await writeLog({ operator: body.operator || 'admin', action: 'UPDATE_MODULE', actionLabel: '更新模块', targetType: 'module', targetId: id, detail: updated.name });
    return ok<ModuleItem>(updated);
  }

  // DELETE /api/modules/:id 删除
  if (method === 'DELETE') {
    const [removed] = modules.splice(idx, 1);
    await writeTable('modules', modules);
    await writeLog({ operator: 'admin', action: 'DELETE_MODULE', actionLabel: '删除模块', targetType: 'module', targetId: id, detail: removed.name });
    return ok(null);
  }

  return ok(null);
});
