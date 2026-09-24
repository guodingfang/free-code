import { defineEventHandler, getRouterParam, readBody } from 'h3';
import type { ApiResponse, UserItem } from '@free-code/types';
import { now, readTable, writeTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import { writeLog } from '../../utils/log';

export default defineEventHandler(async (event): Promise<ApiResponse<unknown>> => {
  const method = event.method;
  const id = getRouterParam(event, 'id') || '';
  const users = await readTable<UserItem>('users');
  const user = users.find((user) => user.id === id);
  if (!user) return fail('用户不存在');

  // PUT /api/users/:id 更新
  if (method === 'PUT') {
    const body = (await readBody(event)) as Partial<Pick<UserItem, 'nickname' | 'roleIds' | 'status'>>;
    Object.assign(user, body, { updatedAt: now() });
    await writeTable('users', users);
    await writeLog({ operator: user.username, action: 'UPDATE_USER', actionLabel: '更新用户', targetType: 'user', targetId: id, detail: user.username });
    return ok<UserItem>(user);
  }

  // DELETE /api/users/:id 删除
  if (method === 'DELETE') {
    await writeTable('users', users.filter((user) => user.id !== id));
    await writeLog({ operator: user.username, action: 'DELETE_USER', actionLabel: '删除用户', targetType: 'user', targetId: id });
    return ok<null>(null);
  }

  return fail('不支持的请求方法');
});
