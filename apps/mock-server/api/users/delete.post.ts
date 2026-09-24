import { defineEventHandler, readBody } from 'h3';
import type { ApiResponse, UserItem } from '@free-code/types';
import { now, readTable, writeTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import { writeLog } from '../../utils/log';

/** POST /api/users/delete —— 软删（deletedAt 标记），列表默认剔除 */
export default defineEventHandler(async (event): Promise<ApiResponse<null>> => {
  const body = (await readBody(event)) as { id: string };
  const users = await readTable<UserItem>('users');
  const user = users.find((user) => user.id === body.id);
  if (!user) return fail('用户不存在');
  (user as UserItem & { deletedAt?: string | null }).deletedAt = now();
  user.updatedAt = now();
  await writeTable('users', users);
  await writeLog({ operator: user.username, action: 'DELETE_USER', actionLabel: '删除用户', targetType: 'user', targetId: body.id, detail: user.username });
  return ok<null>(null);
});
