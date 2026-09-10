import { defineEventHandler, readBody } from 'h3';
import type { ApiResponse, MenuItem } from '@free-code/types';
import { now, readTable, writeTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import { writeLog } from '../../utils/log';

/** POST /api/menus/update —— body { id, ...Partial<Menu> }（code 唯一；不可设自身为父级） */
export default defineEventHandler(async (event): Promise<ApiResponse<MenuItem>> => {
  const body = (await readBody(event)) as Partial<MenuItem> & { id: string };
  const menus = await readTable<MenuItem>('menus');
  const cur = menus.find((m) => m.id === body.id && !(m as MenuItem & { deletedAt?: string }).deletedAt);
  if (!cur) return fail('菜单不存在');
  if (body.code && body.code !== cur.code && menus.some((m) => m.code === body.code)) return fail('菜单编码已存在');
  if (body.parentId === body.id) return fail('不能将菜单设为自己的子级');
  const updated: MenuItem = {
    ...cur,
    ...body,
    id: cur.id,
    parentId: body.parentId !== undefined ? body.parentId : cur.parentId,
    sort: body.sort ?? cur.sort,
    visible: body.visible ?? cur.visible,
    createdAt: cur.createdAt,
    updatedAt: now(),
  };
  const idx = menus.findIndex((m) => m.id === body.id);
  menus[idx] = updated;
  await writeTable('menus', menus);
  await writeLog({ operator: 'admin', action: 'UPDATE_MENU', actionLabel: '更新菜单', targetType: 'menu', targetId: body.id, detail: updated.label });
  return ok<MenuItem>(updated);
});
