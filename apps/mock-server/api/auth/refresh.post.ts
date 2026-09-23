import { defineEventHandler, readBody } from 'h3';
import type { ApiResponse, RefreshResult } from '@free-code/types';
import { ok, fail } from '../../utils/response';
import { accessTtlSeconds, signToken } from '../../utils/auth';
import { rotateRefresh } from '../../utils/session';

/**
 * POST /api/auth/refresh —— 白名单（调用它时 access token 必然是过期的）。
 *
 * 失败**一律** 1002 + 同一句文案：不存在 / 已过期 / 已复用 / 已登出广播，一律不区分，避免被探测。
 * 不写审计日志：每会话 15 分钟一条会刷爆 sys_log（契约里显式豁免）。
 *
 * 注意契约 §4.9 的 1002 是**双语义**：这里（以及任何业务请求）的 1002 表示"该刷新"，
 * 而 /api/auth/exchange 的 1002 表示"千万别刷新"（兑换失败必须照常启动）。
 * 前端据此**按 URL 排除**，不按 code 判定。
 */
export default defineEventHandler(async (event): Promise<ApiResponse<RefreshResult>> => {
  const body = (await readBody(event)) || {};
  const result = await rotateRefresh(String(body.refreshToken || ''));
  if (!result.ok) return fail('登录已失效', 1002);
  // jti 沿用会话原值（刷新不换 jti，见 utils/session.ts）
  return ok({
    token: signToken(result.record.username, result.record.jti, accessTtlSeconds()),
    expiresIn: accessTtlSeconds(),
    refreshToken: result.refreshToken,
  });
});
