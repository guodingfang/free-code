import { defineEventHandler, getRouterParams, readBody } from 'h3';
import type { ApiResponse, DataSource } from '@free-code/types';
import { now, readTable, writeTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import { writeLog } from '../../utils/log';

export default defineEventHandler(async (event): Promise<ApiResponse<unknown>> => {
  const { id } = getRouterParams(event);
  const dataSources = await readTable<DataSource>('dataSources');
  const idx = dataSources.findIndex((d) => d.id === id);
  if (idx === -1) return fail('数据源不存在', 404);

  const method = event.method;

  // GET /api/dataSources/:id 详情
  if (method === 'GET') {
    return ok<DataSource>(dataSources[idx]);
  }

  // PUT /api/dataSources/:id 更新
  if (method === 'PUT') {
    const body = (await readBody(event)) as Partial<DataSource> & { operator?: string };
    const cur = dataSources[idx];
    if (body.code && body.code !== cur.code && dataSources.some((d) => d.code === body.code)) return fail('数据源编码已存在');
    const updated: DataSource = {
      ...cur,
      ...body,
      id: cur.id,
      code: body.code || cur.code,
      moduleId: body.moduleId || cur.moduleId,
      updatedAt: now(),
    };
    dataSources[idx] = updated;
    await writeTable('dataSources', dataSources);
    await writeLog({
      operator: body.operator || 'admin',
      action: 'UPDATE_DATASOURCE',
      actionLabel: '更新数据源',
      targetType: 'datasource',
      targetId: id,
      detail: updated.name,
    });
    return ok<DataSource>(updated);
  }

  // DELETE /api/dataSources/:id 删除
  if (method === 'DELETE') {
    const [removed] = dataSources.splice(idx, 1);
    await writeTable('dataSources', dataSources);
    await writeLog({
      operator: 'admin',
      action: 'DELETE_DATASOURCE',
      actionLabel: '删除数据源',
      targetType: 'datasource',
      targetId: id,
      detail: removed.name,
    });
    return ok(null);
  }

  return ok(null);
});
