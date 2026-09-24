import { defineEventHandler, readBody } from 'h3';
import type { ApiResponse, RoleItem } from '@free-code/types';
import { now, readTable, writeTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import { writeLog } from '../../utils/log';

/** POST /api/roles/update —— body { id, ...Partial<Role> } */
export default defineEventHandler(async (event): Promise<ApiResponse<RoleItem>> => {
  const body = (await readBody(event)) as { id: string; code?: string; name?: string; description?: string; menuCodes?: string[] };
  const roles = await readTable<RoleItem>('roles');
  const role = roles.find((role) => role.id === body.id && !(role as RoleItem & { deletedAt?: string }).deletedAt);
  if (!role) return fail('角色不存在');
  if (body.code !== undefined && body.code !== role.code) {
    if (roles.some((role) => role.code === body.code)) return fail('角色编码已存在');
    role.code = body.code;
  }
  if (body.name !== undefined) role.name = body.name;
  if (body.description !== undefined) role.description = body.description;
  if (body.menuCodes !== undefined) role.menuCodes = body.menuCodes;
  role.updatedAt = now();
  await writeTable('roles', roles);
  await writeLog({ operator: role.code, action: 'UPDATE_ROLE', actionLabel: '更新角色', targetType: 'role', targetId: body.id, detail: role.name });
  return ok<RoleItem>(role);
});
