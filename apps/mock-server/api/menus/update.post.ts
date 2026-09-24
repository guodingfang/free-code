import { defineEventHandler, readBody } from 'h3';
import type { ApiResponse, MenuItem } from '@free-code/types';
import { now, readTable, writeTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import { writeLog } from '../../utils/log';

/** POST /api/menus/update —— body { id, ...Partial<Menu> }（code 唯一；不可设自身为父级） */
export default defineEventHandler(async (event): Promise<ApiResponse<MenuItem>> => {
  const body = (await readBody(event)) as Partial<MenuItem> & { id: string };
  const menus = await readTable<MenuItem>('menus');
  const current = menus.find((menu) => menu.id === body.id && !(menu as MenuItem & { deletedAt?: string }).deletedAt);
  if (!current) return fail('菜单不存在');
  if (body.code && body.code !== current.code && menus.some((menu) => menu.code === body.code)) return fail('菜单编码已存在');
  if (body.parentId === body.id) return fail('不能将菜单设为自己的子级');
  const updated: MenuItem = {
    ...current,
    ...body,
    id: current.id,
    parentId: body.parentId !== undefined ? body.parentId : current.parentId,
    sort: body.sort ?? current.sort,
    visible: body.visible ?? current.visible,
    createdAt: current.createdAt,
    updatedAt: now(),
  };
  const index = menus.findIndex((menu) => menu.id === body.id);
  menus[index] = updated;
  await writeTable('menus', menus);
  await writeLog({ operator: 'admin', action: 'UPDATE_MENU', actionLabel: '更新菜单', targetType: 'menu', targetId: body.id, detail: updated.label });
  return ok<MenuItem>(updated);
});
