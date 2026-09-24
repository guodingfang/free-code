import { defineEventHandler, readBody } from 'h3';
import type { ApiResponse, UserItem } from '@free-code/types';
import { genId, now, readTable, writeTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import { writeLog } from '../../utils/log';

type UserCreateInput = {
  username: string;
  nickname: string;
  password: string;
  roleIds: string[];
  status: 1 | 0;
};

/** POST /api/users —— 新建用户 */
export default defineEventHandler(async (event): Promise<ApiResponse<UserItem>> => {
  const body = (await readBody(event)) as UserCreateInput;
  if (!body.username || !body.nickname || !body.password) return fail('缺少 username / nickname / password');
  const users = await readTable<UserItem>('users');
  if (users.some((user) => user.username === body.username)) return fail('用户名已存在');
  const timestamp = now();
  const user: UserItem = {
    id: genId('u'),
    username: body.username,
    nickname: body.nickname,
    password: body.password,
    roleIds: body.roleIds || [],
    status: body.status ?? 1,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  users.push(user);
  await writeTable('users', users);
  await writeLog({ operator: body.username, action: 'CREATE_USER', actionLabel: '创建用户', targetType: 'user', targetId: user.id, detail: body.username });
  return ok<UserItem>(user);
});
