import { defineEventHandler, readBody } from 'h3';
import type { ApiResponse, LoginResult, RoleItem, UserItem } from '@free-code/types';
import { readTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import { computePermissions, signToken } from '../../utils/auth';
import { writeLog } from '../../utils/log';

export default defineEventHandler(async (event): Promise<ApiResponse<LoginResult>> => {
  const body = (await readBody(event)) || {};
  const users = await readTable<UserItem>('users');
  const roles = await readTable<RoleItem>('roles');
  const user = users.find((u) => u.username === body.username && u.password === body.password);
  if (!user) return fail('账号或密码错误');
  if (user.status === 0) return fail('账号已被禁用');
  const token = signToken(user.username);
  await writeLog({ operator: user.username, action: 'LOGIN', actionLabel: '登录', targetType: 'auth', targetId: user.id, detail: user.username });
  return ok({
    token,
    userInfo: { id: user.id, username: user.username, nickname: user.nickname, roleIds: user.roleIds },
    permissions: computePermissions(user.roleIds, roles),
  });
});
