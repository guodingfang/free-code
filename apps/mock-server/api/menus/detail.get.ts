import { defineEventHandler, getQuery } from 'h3';
import type { ApiResponse, MenuItem } from '@free-code/types';
import { readTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';

/** GET /api/menus/detail?id= —— 菜单详情 */
export default defineEventHandler(async (event): Promise<ApiResponse<MenuItem>> => {
  const query = getQuery(event) as { id?: string };
  const menus = await readTable<MenuItem>('menus');
  const menu = menus.find((menu) => menu.id === query.id && !(menu as MenuItem & { deletedAt?: string }).deletedAt);
  if (!menu) return fail('菜单不存在');
  return ok<MenuItem>(menu);
});
