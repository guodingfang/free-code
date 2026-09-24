import { defineEventHandler, readBody } from 'h3';
import type { ApiResponse, LoginResult, RoleItem, UserItem } from '@free-code/types';
import { readTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import { accessTtlSeconds, signToken } from '../../utils/auth';
import { issueSession } from '../../utils/session';
import { writeLog } from '../../utils/log';

export default defineEventHandler(async (event): Promise<ApiResponse<LoginResult>> => {
  const body = (await readBody(event)) || {};
  const users = await readTable<UserItem>('users');
  const roles = await readTable<RoleItem>('roles');
  const user = users.find((user) => user.username === body.username && user.password === body.password);
  if (!user) return fail('账号或密码错误');
  if (user.status === 0) return fail('账号已被禁用');
  // 建会话：签发的 refresh token 带的 epoch 必须是"当前"的（见 utils/session.ts issueSession）
  const session = await issueSession(user.id, user.username);
  await writeLog({
    operator: user.username,
    action: 'LOGIN',
    actionLabel: '登录',
    targetType: 'auth',
    targetId: user.id,
    detail: user.username,
  });
  // 契约 §4.2：登录返回 { token, expiresIn, refreshToken, user }，权限由 GET /api/auth/user 另取
  return ok({
    token: signToken(user.username, session.jti, accessTtlSeconds()),
    expiresIn: accessTtlSeconds(),
    refreshToken: session.refreshToken,
    user: { id: user.id, username: user.username, nickname: user.nickname, roleIds: user.roleIds },
  });
});
