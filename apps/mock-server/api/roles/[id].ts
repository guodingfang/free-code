import { defineEventHandler, getRouterParam, readBody } from 'h3';
import type { ApiResponse, RoleItem, UserItem } from '@free-code/types';
import { now, readTable, writeTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import { writeLog } from '../../utils/log';

export default defineEventHandler(async (event): Promise<ApiResponse<unknown>> => {
  const method = event.method;
  const id = getRouterParam(event, 'id') || '';
  const roles = await readTable<RoleItem>('roles');
  const role = roles.find((role) => role.id === id);
  if (!role) return fail('角色不存在');

  // PUT /api/roles/:id 更新
  if (method === 'PUT') {
    const body = (await readBody(event)) as Partial<Pick<RoleItem, 'code' | 'name' | 'description' | 'menuCodes'>>;
    Object.assign(role, body, { updatedAt: now() });
    await writeTable('roles', roles);
    await writeLog({ operator: role.code, action: 'UPDATE_ROLE', actionLabel: '更新角色', targetType: 'role', targetId: id, detail: role.name });
    return ok<RoleItem>(role);
  }

  // DELETE /api/roles/:id 删除（检查被引用）
  if (method === 'DELETE') {
    const users = await readTable<UserItem>('users');
    if (users.some((user) => user.roleIds.includes(id))) return fail('该角色仍被用户引用，无法删除');
    await writeTable('roles', roles.filter((role) => role.id !== id));
    await writeLog({ operator: role.code, action: 'DELETE_ROLE', actionLabel: '删除角色', targetType: 'role', targetId: id, detail: role.name });
    return ok<null>(null);
  }

  return fail('不支持的请求方法');
});
