import { defineEventHandler, readBody } from 'h3';
import type { ApiResponse, MenuItem } from '@free-code/types';
import { genId, now, readTable, writeTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import { writeLog } from '../../utils/log';

/** POST /api/menus —— 新建菜单 { parentId?, code, label, icon?, path?, sort?, visible? } */
export default defineEventHandler(async (event): Promise<ApiResponse<MenuItem>> => {
  const body = (await readBody(event)) as Omit<MenuItem, 'id' | 'createdAt' | 'updatedAt'>;
  if (!body.code || !body.label) return fail('缺少 code 或 label');
  const menus = await readTable<MenuItem>('menus');
  if (menus.some((menu) => menu.code === body.code)) return fail('菜单编码已存在');
  const timestamp = now();
  const menu: MenuItem = {
    id: genId('m'),
    parentId: body.parentId || null,
    code: body.code,
    label: body.label,
    icon: body.icon,
    path: body.path,
    sort: body.sort ?? 0,
    visible: body.visible ?? true,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  menus.push(menu);
  await writeTable('menus', menus);
  await writeLog({ operator: 'admin', action: 'CREATE_MENU', actionLabel: '创建菜单', targetType: 'menu', targetId: menu.id, detail: body.label });
  return ok<MenuItem>(menu);
});
