import { defineEventHandler, readBody, getRouterParam } from 'h3';
import type { ApiResponse, StyleSet } from '@free-code/types';
import { now, readTable, writeTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import { writeLog } from '../../utils/log';

export default defineEventHandler(async (event): Promise<ApiResponse<unknown>> => {
  const method = event.method;
  const id = getRouterParam(event, 'id')!;

  const list = await readTable<StyleSet>('styleSets');
  const index = list.findIndex((styleSet) => styleSet.id === id);

  // GET /api/stylesets/:id 样式集详情
  if (method === 'GET') {
    if (index === -1) return fail('样式集不存在', 404);
    return ok<StyleSet>(list[index]);
  }

  // PUT /api/stylesets/:id 更新样式集
  if (method === 'PUT') {
    if (index === -1) return fail('样式集不存在', 404);
    const body = (await readBody(event)) as Partial<StyleSet>;
    const old = list[index];
    // code 唯一性（排除自身）
    if (
      body.code?.trim() &&
      body.code.trim() !== old.code &&
      list.some((styleSet) => styleSet.code === body.code!.trim())
    ) {
      return fail('样式集编码已存在');
    }
    const updated: StyleSet = {
      ...old,
      code: body.code?.trim() ?? old.code,
      name: body.name?.trim() ?? old.name,
      description: body.description?.trim() ?? old.description,
      status: body.status ?? old.status,
      tokens: body.tokens ?? old.tokens,
      updatedAt: now(),
    };
    list[index] = updated;
    await writeTable('styleSets', list);
    await writeLog({ operator: 'admin', action: 'UPDATE_STYLESET', actionLabel: '更新样式集', targetType: 'styleset', targetId: id, detail: updated.name });
    return ok<StyleSet>(updated);
  }

  // DELETE /api/stylesets/:id 删除样式集
  if (method === 'DELETE') {
    if (index === -1) return fail('样式集不存在', 404);
    const removed = list.splice(index, 1)[0];
    await writeTable('styleSets', list);
    await writeLog({ operator: 'admin', action: 'DELETE_STYLESET', actionLabel: '删除样式集', targetType: 'styleset', targetId: id, detail: removed.name });
    return ok<null>(null);
  }

  return { code: 1, data: null, message: '不支持的请求方法' } as ApiResponse<null>;
});
