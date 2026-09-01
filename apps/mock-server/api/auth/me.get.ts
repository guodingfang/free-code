import { defineEventHandler, getHeader } from 'h3';
import type { ApiResponse, LoginResult } from '@free-code/types';
import { ok, fail } from '../../utils/response';
import { getUserByToken } from '../../utils/auth';

export default defineEventHandler(async (event): Promise<ApiResponse<LoginResult>> => {
  const auth = getHeader(event, 'authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const found = await getUserByToken(token);
  if (!found) return fail('登录已失效', 401);
  return ok({ token, userInfo: found.userInfo, permissions: found.permissions });
});
