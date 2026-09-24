import { defineEventHandler, readBody } from 'h3';
import type { ApiResponse, ExchangeResult, UserItem } from '@free-code/types';
import { readTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import { accessTtlSeconds, signToken } from '../../utils/auth';
import { issueSession } from '../../utils/session';
import { takeTicket } from '../../utils/ticket';

/**
 * POST /api/auth/exchange —— 白名单接口，用票据换一对令牌（见 docs/F1票据登录态实施方案.md §3.1）。
 *
 * 三条要点：
 * 1. **独立签发新 JWT**（§3.4 选项 A）：新 jti、新 refresh family，不是把发起方那张复制过来
 *    —— editor 的会话因此可单独审计与吊销；发起方登出则靠 epoch 用户级广播让它一起失效。
 * 2. 失败**一律同一句文案 + 1002**（§3.2：不存在 / 已过期 / 已用过不区分，避免被探测）。
 *    前端**绝不能**因这个 1002 去刷新（契约 §4.9 的 1002 双语义）——`/auth/exchange` 已在
 *    `packages/utils/src/authRefresh.ts` 的排除名单里，别动它。
 * 3. 响应**与 login 同形**（含 `refreshToken`）：少了它，editor 15 分钟后会静默掉线
 *    且无法自愈（F1 §4.1 的警告）。
 *
 * 审计记在**签发**一侧（契约 §5.3），所以这里不写日志。
 */
export default defineEventHandler(async (event): Promise<ApiResponse<ExchangeResult>> => {
  const body = (await readBody(event)) || {};
  const record = await takeTicket(String(body.ticket || ''));
  if (!record) return fail('票据无效或已过期', 1002);

  const users = await readTable<UserItem>('users');
  const user = users.find((user) => user.id === record.userId);
  if (!user) return fail('票据无效或已过期', 1002);
  if (user.status === 0) return fail('账号已被禁用');

  // 新会话：新 jti + 新 refresh family（票据记录里的 jti 只用于"登出即作废"的判定，不用于签发）
  const session = await issueSession(user.id, user.username);
  return ok<ExchangeResult>({
    token: signToken(user.username, session.jti, accessTtlSeconds()),
    expiresIn: accessTtlSeconds(),
    refreshToken: session.refreshToken,
    user: { id: user.id, username: user.username, nickname: user.nickname, roleIds: user.roleIds },
  });
});
