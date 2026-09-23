import { defineEventHandler, getHeader, readBody } from 'h3';
import type { ApiResponse } from '@free-code/types';
import { ok, fail } from '../../utils/response';
import { getUserByToken } from '../../utils/auth';
import { bumpEpoch, resolveRefreshOwner } from '../../utils/session';

/**
 * POST /api/auth/logout —— 用户级广播（契约 §4.2 / F-3 §二）。
 *
 * 为什么在白名单里：access token 往往已经过期（这正是用户点"退出登录"的常见时机），
 * 若还要求 Bearer 有效，广播就发不出去。代价是它未鉴权即可提升代际，所以：
 * **必须先证明"你有权让此人下线"再改状态** —— 拿一个乱串来打，不做任何副作用。
 */
export default defineEventHandler(async (event): Promise<ApiResponse<null>> => {
  let body: { refreshToken?: string } = {};
  try {
    body = ((await readBody(event)) || {}) as { refreshToken?: string };
  } catch {
    body = {}; // 无 body 的调用（旧前端）不应 500
  }

  // ① 凭 refreshToken 定位用户（AT 已过期时唯一可用的一条）
  const owner = await resolveRefreshOwner(String(body.refreshToken || ''));
  if (owner) {
    await bumpEpoch(owner.userId);
    return ok(null);
  }

  // ② 兜底：凭仍有效的 Bearer
  const auth = getHeader(event, 'authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const found = await getUserByToken(token);
  if (found) {
    await bumpEpoch(found.user.id);
    return ok(null);
  }

  // ③ 两者都无效 → 不改任何状态
  return fail('登录已失效', 1002);
});
