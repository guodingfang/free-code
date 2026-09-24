import { defineEventHandler, getRouterParams, readBody } from 'h3';
import type { ApiResponse, MenuItem } from '@free-code/types';
import { now, readTable, writeTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import { writeLog } from '../../utils/log';

export default defineEventHandler(async (event): Promise<ApiResponse<unknown>> => {
  const { id } = getRouterParams(event);
  const menus = await readTable<MenuItem>('menus');
  const index = menus.findIndex((menu) => menu.id === id);
  if (index === -1) return fail('菜单不存在', 404);

  const method = event.method;

  // GET /api/menus/:id 详情
  if (method === 'GET') {
    return ok<MenuItem>(menus[index]);
  }

  // PUT /api/menus/:id 更新
  if (method === 'PUT') {
    const body = (await readBody(event)) as Partial<MenuItem>;
    const current = menus[index];
    // code 唯一校验（排除自身）
    if (body.code && body.code !== current.code && menus.some((menu) => menu.code === body.code)) {
      return fail('菜单编码已存在');
    }
    // 不能将自己设为自己的子级
    if (body.parentId === id) return fail('不能将菜单设为自己的子级');
    const updated: MenuItem = {
      ...current,
      ...body,
      id: current.id,
      createdAt: current.createdAt,
      updatedAt: now(),
    };
    menus[index] = updated;
    await writeTable('menus', menus);
    await writeLog({ operator: 'admin', action: 'UPDATE_MENU', actionLabel: '更新菜单', targetType: 'menu', targetId: id, detail: updated.label });
    return ok<MenuItem>(updated);
  }

  // DELETE /api/menus/:id 删除
  if (method === 'DELETE') {
    // 检查是否有子菜单
    const children = menus.filter((menu) => menu.parentId === id);
    if (children.length > 0) return fail('请先删除子菜单');
    const [removed] = menus.splice(index, 1);
    await writeTable('menus', menus);
    await writeLog({ operator: 'admin', action: 'DELETE_MENU', actionLabel: '删除菜单', targetType: 'menu', targetId: id, detail: removed.label });
    return ok(null);
  }

  return ok(null);
});
