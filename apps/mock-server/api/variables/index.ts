import { defineEventHandler, getQuery, readBody } from 'h3';
import type { ApiResponse, ModuleVariable, ModuleVariableListResult, ModuleVariableType } from '@free-code/types';
import { genId, now, readTable, writeTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import { writeLog } from '../../utils/log';

const VALUE_TYPES: ModuleVariableType[] = ['string', 'number', 'boolean', 'object'];

export default defineEventHandler(async (event): Promise<ApiResponse<unknown>> => {
  const method = event.method;

  // GET /api/variables 列表（关键字/模块/值类型/状态 + 分页，updatedAt 倒序）
  if (method === 'GET') {
    const query = getQuery(event) as {
      page?: string;
      pageSize?: string;
      keyword?: string;
      moduleId?: string;
      valueType?: string;
      status?: string;
    };
    let list = await readTable<ModuleVariable>('variables');

    if (query.keyword) {
      const kw = query.keyword.trim();
      list = list.filter((v) => v.name.includes(kw) || v.code.includes(kw) || (v.description || '').includes(kw));
    }
    if (query.moduleId) list = list.filter((v) => v.moduleId === query.moduleId);
    if (query.valueType) list = list.filter((v) => v.valueType === query.valueType);
    if (query.status) list = list.filter((v) => v.status === query.status);
    list = list.slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const total = list.length;
    const page = Number(query.page || 1);
    const pageSize = Number(query.pageSize || 10);
    const start = (page - 1) * pageSize;
    return ok<ModuleVariableListResult>({ list: list.slice(start, start + pageSize), total });
  }

  // POST /api/variables 创建模块变量
  if (method === 'POST') {
    const body = (await readBody(event)) as Partial<ModuleVariable> & { operator?: string };
    if (!body.code || !body.name || !body.moduleId) return fail('缺少 code、name 或 moduleId');
    const variables = await readTable<ModuleVariable>('variables');
    if (variables.some((v) => v.code === body.code)) return fail('变量编码已存在');
    const { operator, ...rest } = body;
    const t = now();
    const variable: ModuleVariable = {
      id: genId('var'),
      ...rest,
      code: rest.code!,
      name: rest.name!,
      moduleId: rest.moduleId!,
      valueType: VALUE_TYPES.includes(rest.valueType as ModuleVariableType) ? (rest.valueType as ModuleVariableType) : 'string',
      value: rest.value,
      status: rest.status || 'enabled',
      description: rest.description || '',
      createdAt: t,
      updatedAt: t,
    };
    variables.push(variable);
    await writeTable('variables', variables);
    await writeLog({
      operator: operator || 'admin',
      action: 'CREATE_VARIABLE',
      actionLabel: '创建模块变量',
      targetType: 'variable',
      targetId: variable.id,
      detail: variable.name,
    });
    return ok<ModuleVariable>(variable);
  }

  return ok(null);
});
