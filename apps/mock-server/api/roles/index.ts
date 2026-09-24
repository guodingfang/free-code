import { defineEventHandler, readBody } from 'h3';
import type { ApiResponse, RoleItem, UserItem } from '@free-code/types';
import { genId, now, readTable, writeTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import { writeLog } from '../../utils/log';

export default defineEventHandler(async (event): Promise<ApiResponse<unknown>> => {
  const method = event.method;

  // GET /api/roles 列表
  if (method === 'GET') {
    return ok<RoleItem[]>(await readTable<RoleItem>('roles'));
  }

  // POST /api/roles 创建
  if (method === 'POST') {
    const body = (await readBody(event)) as { code: string; name: string; description?: string; menuCodes: string[] };
    const roles = await readTable<RoleItem>('roles');
    if (roles.some((role) => role.code === body.code)) return fail('角色编码已存在');
    const timestamp = now();
    const role: RoleItem = {
      id: genId('r'),
      ...body,
      menuCodes: body.menuCodes || [],
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    roles.push(role);
    await writeTable('roles', roles);
    await writeLog({ operator: body.code, action: 'CREATE_ROLE', actionLabel: '创建角色', targetType: 'role', targetId: role.id, detail: body.name });
    return ok<RoleItem>(role);
  }

  return fail('不支持的请求方法');
});
