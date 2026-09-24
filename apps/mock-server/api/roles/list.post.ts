import { defineEventHandler, readBody } from 'h3';
import type { ApiResponse, RoleItem } from '@free-code/types';
import { readTable } from '../../utils/db';
import { ok } from '../../utils/response';

/** POST /api/roles/list —— 角色列表（body 可带 keyword 过滤），返回 Role[] */
export default defineEventHandler(async (event): Promise<ApiResponse<RoleItem[]>> => {
  const body = (await readBody(event).catch(() => ({}))) as { keyword?: string };
  let list = (await readTable<RoleItem>('roles')).filter(
    (role) => !(role as RoleItem & { deletedAt?: string }).deletedAt,
  );
  if (body.keyword) {
    const keyword = String(body.keyword).trim();
    list = list.filter((role) => role.name.includes(keyword) || role.code.includes(keyword));
  }
  return ok<RoleItem[]>(list);
});
