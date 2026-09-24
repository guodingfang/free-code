import { defineEventHandler, readBody } from 'h3';
import type { ApiResponse, MenuItem } from '@free-code/types';
import { now, readTable, writeTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import { writeLog } from '../../utils/log';

/** POST /api/menus/delete —— 软删；存在子菜单则拒绝 */
export default defineEventHandler(async (event): Promise<ApiResponse<null>> => {
  const body = (await readBody(event)) as { id: string };
  const menus = await readTable<MenuItem>('menus');
  const menu = menus.find((menu) => menu.id === body.id);
  if (!menu) return fail('菜单不存在');
  if (menus.some((menu) => menu.parentId === body.id && !(menu as MenuItem & { deletedAt?: string }).deletedAt)) {
    return fail('请先删除子菜单');
  }
  (menu as MenuItem & { deletedAt?: string | null }).deletedAt = now();
  menu.updatedAt = now();
  await writeTable('menus', menus);
  await writeLog({ operator: 'admin', action: 'DELETE_MENU', actionLabel: '删除菜单', targetType: 'menu', targetId: body.id, detail: menu.label });
  return ok<null>(null);
});
