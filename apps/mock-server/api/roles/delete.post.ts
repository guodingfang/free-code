import { defineEventHandler, readBody } from 'h3';
import type { ApiResponse, RoleItem, UserItem } from '@free-code/types';
import { now, readTable, writeTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import { writeLog } from '../../utils/log';

/** POST /api/roles/delete —— 软删；仍被（未删）用户引用则拒绝 */
export default defineEventHandler(async (event): Promise<ApiResponse<null>> => {
  const body = (await readBody(event)) as { id: string };
  const roles = await readTable<RoleItem>('roles');
  const role = roles.find((role) => role.id === body.id);
  if (!role) return fail('角色不存在');
  const users = await readTable<UserItem>('users');
  if (users.some((user) => !user.deletedAt && user.roleIds?.includes(body.id))) return fail('该角色仍被用户引用，无法删除');
  (role as RoleItem & { deletedAt?: string | null }).deletedAt = now();
  role.updatedAt = now();
  await writeTable('roles', roles);
  await writeLog({ operator: role.code, action: 'DELETE_ROLE', actionLabel: '删除角色', targetType: 'role', targetId: body.id, detail: role.name });
  return ok<null>(null);
});
