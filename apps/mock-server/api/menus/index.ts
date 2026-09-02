import { defineEventHandler, readBody } from 'h3';
import type { ApiResponse, MenuItem } from '@free-code/types';
import { genId, now, readTable, writeTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import { writeLog } from '../../utils/log';

export default defineEventHandler(async (event): Promise<ApiResponse<unknown>> => {
  const method = event.method;

  // GET /api/menus 列表
  if (method === 'GET') {
    const menus = await readTable<MenuItem>('menus');
    // 按 sort 排序
    menus.sort((a, b) => a.sort - b.sort);
    return ok<MenuItem[]>(menus);
  }

  // POST /api/menus 创建
  if (method === 'POST') {
    const body = (await readBody(event)) as Omit<MenuItem, 'id' | 'createdAt' | 'updatedAt'>;
    const menus = await readTable<MenuItem>('menus');
    if (menus.some((m) => m.code === body.code)) return fail('菜单编码已存在');
    const t = now();
    const menu: MenuItem = {
      id: genId('m'),
      parentId: body.parentId || null,
      code: body.code,
      label: body.label,
      icon: body.icon,
      path: body.path,
      sort: body.sort ?? 0,
      visible: body.visible ?? true,
      createdAt: t,
      updatedAt: t,
    };
    menus.push(menu);
    await writeTable('menus', menus);
    await writeLog({ operator: 'admin', action: 'CREATE_MENU', actionLabel: '创建菜单', targetType: 'menu', targetId: menu.id, detail: body.label });
    return ok<MenuItem>(menu);
  }

  return fail('不支持的请求方法');
});
