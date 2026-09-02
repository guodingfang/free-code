import { defineEventHandler, getRouterParams, readBody } from 'h3';
import type { ApiResponse, ModuleVariable, ModuleVariableType } from '@free-code/types';
import { now, readTable, writeTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import { writeLog } from '../../utils/log';

const VALUE_TYPES: ModuleVariableType[] = ['string', 'number', 'boolean', 'object'];

export default defineEventHandler(async (event): Promise<ApiResponse<unknown>> => {
  const { id } = getRouterParams(event);
  const variables = await readTable<ModuleVariable>('variables');
  const idx = variables.findIndex((v) => v.id === id);
  if (idx === -1) return fail('变量不存在', 404);

  const method = event.method;

  // GET /api/variables/:id 详情
  if (method === 'GET') {
    return ok<ModuleVariable>(variables[idx]);
  }

  // PUT /api/variables/:id 更新
  if (method === 'PUT') {
    const body = (await readBody(event)) as Partial<ModuleVariable> & { operator?: string };
    const cur = variables[idx];
    if (body.code && body.code !== cur.code && variables.some((v) => v.code === body.code)) return fail('变量编码已存在');
    // value/valueType 可能为 falsy（0/false/null），必须保留显式赋值
    const updated: ModuleVariable = {
      ...cur,
      ...body,
      id: cur.id,
      code: body.code || cur.code,
      moduleId: body.moduleId || cur.moduleId,
      valueType: body.valueType && VALUE_TYPES.includes(body.valueType) ? body.valueType : cur.valueType,
      updatedAt: now(),
    };
    variables[idx] = updated;
    await writeTable('variables', variables);
    await writeLog({
      operator: body.operator || 'admin',
      action: 'UPDATE_VARIABLE',
      actionLabel: '更新模块变量',
      targetType: 'variable',
      targetId: id,
      detail: updated.name,
    });
    return ok<ModuleVariable>(updated);
  }

  // DELETE /api/variables/:id 删除
  if (method === 'DELETE') {
    const [removed] = variables.splice(idx, 1);
    await writeTable('variables', variables);
    await writeLog({
      operator: 'admin',
      action: 'DELETE_VARIABLE',
      actionLabel: '删除模块变量',
      targetType: 'variable',
      targetId: id,
      detail: removed.name,
    });
    return ok(null);
  }

  return ok(null);
});
