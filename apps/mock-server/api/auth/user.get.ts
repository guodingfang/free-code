import { defineEventHandler, getHeader } from 'h3';
import type { ApiResponse, AuthUserResult } from '@free-code/types';
import { ok, fail } from '../../utils/response';
import { getUserByToken } from '../../utils/auth';

// GET /api/auth/user —— 当前用户 + 权限码（新契约 §4.2，替代旧 /auth/me）
export default defineEventHandler(async (event): Promise<ApiResponse<AuthUserResult>> => {
  const auth = getHeader(event, 'authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const found = await getUserByToken(token);
  // 业务码对齐契约 §4.9：1002 = 未认证 / token 无效或过期（原为 401，与文档不一致）
  if (!found) return fail('登录已失效', 1002);
  return ok({ user: found.userInfo, permissions: found.permissions });
});
