import { defineEventHandler, readBody } from 'h3';
import type { ApiResponse, MenuItem } from '@free-code/types';
import { readTable } from '../../utils/db';
import { ok } from '../../utils/response';

/** POST /api/menus/list —— 菜单树列表（body 可带 roleId），按 sort 升序，返回 Menu[] */
export default defineEventHandler(async (event): Promise<ApiResponse<MenuItem[]>> => {
  const body = (await readBody(event).catch(() => ({}))) as { roleId?: string };
  let menus = (await readTable<MenuItem>('menus')).filter((m) => !(m as MenuItem & { deletedAt?: string }).deletedAt);
  menus = menus.slice().sort((a, b) => a.sort - b.sort);
  return ok<MenuItem[]>(menus);
});
