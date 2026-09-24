import { defineEventHandler, readBody } from 'h3';
import type { ApiResponse, RoleItem } from '@free-code/types';
import { genId, now, readTable, writeTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import { writeLog } from '../../utils/log';

/** POST /api/roles —— 新建角色 { code, name, description?, menuCodes } */
export default defineEventHandler(async (event): Promise<ApiResponse<RoleItem>> => {
  const body = (await readBody(event)) as { code: string; name: string; description?: string; menuCodes: string[] };
  if (!body.code || !body.name) return fail('缺少 code 或 name');
  const roles = await readTable<RoleItem>('roles');
  if (roles.some((role) => role.code === body.code)) return fail('角色编码已存在');
  const timestamp = now();
  const role: RoleItem = {
    id: genId('r'),
    code: body.code,
    name: body.name,
    description: body.description || '',
    menuCodes: body.menuCodes || [],
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  roles.push(role);
  await writeTable('roles', roles);
  await writeLog({ operator: body.code, action: 'CREATE_ROLE', actionLabel: '创建角色', targetType: 'role', targetId: role.id, detail: body.name });
  return ok<RoleItem>(role);
});
