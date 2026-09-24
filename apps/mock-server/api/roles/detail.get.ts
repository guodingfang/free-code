import { defineEventHandler, getQuery } from 'h3';
import type { ApiResponse, RoleItem } from '@free-code/types';
import { readTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';

/** GET /api/roles/detail?id= —— 角色详情 */
export default defineEventHandler(async (event): Promise<ApiResponse<RoleItem>> => {
  const query = getQuery(event) as { id?: string };
  const roles = await readTable<RoleItem>('roles');
  const role = roles.find((role) => role.id === query.id && !(role as RoleItem & { deletedAt?: string }).deletedAt);
  if (!role) return fail('角色不存在');
  return ok<RoleItem>(role);
});
