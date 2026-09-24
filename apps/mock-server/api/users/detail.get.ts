import { defineEventHandler, getQuery } from 'h3';
import type { ApiResponse, UserItem } from '@free-code/types';
import { readTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';

/** GET /api/users/detail?id= —— 用户详情（无 password） */
export default defineEventHandler(async (event): Promise<ApiResponse<Omit<UserItem, 'password'>>> => {
  const query = getQuery(event) as { id?: string };
  const id = query.id || '';
  const users = await readTable<UserItem>('users');
  const user = users.find((user) => user.id === id && !user.deletedAt);
  if (!user) return fail('用户不存在');
  const { password: _pw, ...rest } = user;
  return ok<Omit<UserItem, 'password'>>(rest);
});
