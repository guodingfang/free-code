import { defineEventHandler, getRouterParams, readBody } from 'h3';
import type { ApiResponse, StyleSet } from '@free-code/types';
import { now, readTable, writeTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import { writeLog } from '../../utils/log';

export default defineEventHandler(async (event): Promise<ApiResponse<unknown>> => {
  const { id } = getRouterParams(event);
  const styleSets = await readTable<StyleSet>('styleSets');
  const idx = styleSets.findIndex((s) => s.id === id);
  if (idx === -1) return fail('样式集不存在', 404);

  const method = event.method;

  // GET /api/styleSets/:id 详情
  if (method === 'GET') {
    return ok<StyleSet>(styleSets[idx]);
  }

  // PUT /api/styleSets/:id 更新
  if (method === 'PUT') {
    const body = (await readBody(event)) as Partial<StyleSet> & { operator?: string };
    const cur = styleSets[idx];
    if (body.code && body.code !== cur.code && styleSets.some((s) => s.code === body.code)) return fail('样式集编码已存在');
    const updated: StyleSet = {
      ...cur,
      ...body,
      id: cur.id,
      code: body.code || cur.code,
      updatedAt: now(),
    };
    styleSets[idx] = updated;
    await writeTable('styleSets', styleSets);
    await writeLog({
      operator: body.operator || 'admin',
      action: 'UPDATE_STYLESET',
      actionLabel: '更新样式集',
      targetType: 'styleset',
      targetId: id,
      detail: updated.name,
    });
    return ok<StyleSet>(updated);
  }

  // DELETE /api/styleSets/:id 删除
  if (method === 'DELETE') {
    const [removed] = styleSets.splice(idx, 1);
    await writeTable('styleSets', styleSets);
    await writeLog({
      operator: 'admin',
      action: 'DELETE_STYLESET',
      actionLabel: '删除样式集',
      targetType: 'styleset',
      targetId: id,
      detail: removed.name,
    });
    return ok(null);
  }

  return ok(null);
});
