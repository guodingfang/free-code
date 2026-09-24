import { defineEventHandler, readBody } from 'h3';
import type { ApiResponse, UserItem } from '@free-code/types';
import { now, readTable, writeTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import { writeLog } from '../../utils/log';

/** POST /api/users/reset-password —— body { id, newPassword }（契约 §4.3） */
export default defineEventHandler(async (event): Promise<ApiResponse<null>> => {
  const body = (await readBody(event)) as { id: string; newPassword: string };
  if (!body.newPassword) return fail('新密码不能为空');
  const users = await readTable<UserItem>('users');
  const user = users.find((user) => user.id === body.id && !user.deletedAt);
  if (!user) return fail('用户不存在');
  user.password = body.newPassword;
  user.updatedAt = now();
  await writeTable('users', users);
  await writeLog({ operator: user.username, action: 'RESET_PASSWORD', actionLabel: '重置密码', targetType: 'user', targetId: body.id, detail: user.username });
  return ok<null>(null);
});
