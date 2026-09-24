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
      const keyword = query.keyword.trim();
      list = list.filter(
        (variable) =>
          variable.name.includes(keyword) ||
          variable.code.includes(keyword) ||
          (variable.description || '').includes(keyword),
      );
    }
    if (query.moduleId) list = list.filter((variable) => variable.moduleId === query.moduleId);
    if (query.valueType) list = list.filter((variable) => variable.valueType === query.valueType);
    if (query.status) list = list.filter((variable) => variable.status === query.status);
    list = list.slice().sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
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
    if (variables.some((variable) => variable.code === body.code)) return fail('变量编码已存在');
    const { operator, ...rest } = body;
    const timestamp = now();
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
      createdAt: timestamp,
      updatedAt: timestamp,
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
