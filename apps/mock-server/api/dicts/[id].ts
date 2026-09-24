import { defineEventHandler, getRouterParams, readBody } from 'h3';
import type { ApiResponse, DictItem } from '@free-code/types';
import { now, readTable, writeTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import { writeLog } from '../../utils/log';

export default defineEventHandler(async (event): Promise<ApiResponse<unknown>> => {
  const { id } = getRouterParams(event);
  const dicts = await readTable<DictItem>('dicts');
  const index = dicts.findIndex((dict) => dict.id === id);
  if (index === -1) return fail('字典不存在', 404);

  const method = event.method;

  // GET /api/dicts/:id 详情
  if (method === 'GET') {
    return ok<DictItem>(dicts[index]);
  }

  // PUT /api/dicts/:id 更新
  if (method === 'PUT') {
    const body = (await readBody(event)) as Partial<DictItem> & { operator?: string };
    const current = dicts[index];
    if (body.dictType && body.dictType !== current.dictType && dicts.some((dict) => dict.dictType === body.dictType)) {
      return fail('字典类型已存在');
    }
    const updated: DictItem = {
      ...current,
      ...body,
      id: current.id,
      dictType: body.dictType || current.dictType,
      updatedAt: now(),
    };
    dicts[index] = updated;
    await writeTable('dicts', dicts);
    await writeLog({ operator: body.operator || 'admin', action: 'UPDATE_DICT', actionLabel: '更新字典', targetType: 'dict', targetId: id, detail: updated.dictTypeName });
    return ok<DictItem>(updated);
  }

  // DELETE /api/dicts/:id 删除
  if (method === 'DELETE') {
    const [removed] = dicts.splice(index, 1);
    await writeTable('dicts', dicts);
    await writeLog({ operator: 'admin', action: 'DELETE_DICT', actionLabel: '删除字典', targetType: 'dict', targetId: id, detail: removed.dictTypeName });
    return ok(null);
  }

  return ok(null);
});
