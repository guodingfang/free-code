import { defineEventHandler, getHeader, readBody } from 'h3';
import type { ApiResponse, TicketResult, TicketTarget } from '@free-code/types';
import { ok, fail } from '../../utils/response';
import { getUserByToken } from '../../utils/auth';
import { issueTicket } from '../../utils/ticket';
import { writeLog } from '../../utils/log';

/**
 * POST /api/auth/ticket —— 申领一次性票据，**需鉴权**（见 docs/F1票据登录态实施方案.md §3.1）。
 *
 * 网关白名单里**没有**它，所以必须自己校验 Bearer：mock 的 `middleware/auth.ts:18`
 * 把整个 `/api/auth/` 当白名单跳过，指望中间件等于不校验。
 *
 * 审计按契约 §5.3 记在**签发**这一侧（`userId` / `target`）——真后端也是这么实现的，
 * 兑换那边不再记，否则点一次"编辑"会出两条日志。
 * **票据明文一律不入日志**（§5.3）：`detail` 里只有受众。
 */
export default defineEventHandler(async (event): Promise<ApiResponse<TicketResult>> => {
  const body = (await readBody(event)) || {};
  const target = body.target as TicketTarget;
  // 1001 = 参数校验失败（契约 §4.9 业务码表）
  if (target !== 'editor' && target !== 'renderer') return fail('参数错误', 1001);

  const auth = getHeader(event, 'authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const found = await getUserByToken(token);
  // 与契约 §4.9 的 1002 一致（token 无效 / 已过期）；前端会先刷新再重放这次请求
  if (!found) return fail('登录已失效', 1002);

  const { ticket, expiresIn } = await issueTicket(found.user.id, found.user.username, target, found.jti);
  await writeLog({
    operator: found.user.username,
    action: 'ISSUE_TICKET',
    actionLabel: '签发票据',
    targetType: 'auth',
    targetId: found.user.id,
    detail: `target=${target}`,
  });
  return ok<TicketResult>({ ticket, expiresIn });
});
