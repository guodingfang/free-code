import { defineEventHandler, readBody } from 'h3';
import type { ApiResponse, UserItem } from '@free-code/types';
import { now, readTable, writeTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import { writeLog } from '../../utils/log';

/** POST /api/users/update —— body { id, ...partial }（不含 username/password 变更） */
export default defineEventHandler(async (event): Promise<ApiResponse<UserItem>> => {
  const body = (await readBody(event)) as { id: string; nickname?: string; roleIds?: string[]; status?: 1 | 0 };
  const users = await readTable<UserItem>('users');
  const user = users.find((user) => user.id === body.id && !user.deletedAt);
  if (!user) return fail('用户不存在');
  if (body.nickname !== undefined) user.nickname = body.nickname;
  if (body.roleIds !== undefined) user.roleIds = body.roleIds;
  if (body.status !== undefined) user.status = body.status;
  user.updatedAt = now();
  await writeTable('users', users);
  await writeLog({ operator: user.username, action: 'UPDATE_USER', actionLabel: '更新用户', targetType: 'user', targetId: body.id, detail: user.username });
  return ok<UserItem>(user);
});
