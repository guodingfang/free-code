import { defineEventHandler, getHeader, getRequestURL } from 'h3';
import { fail } from '../utils/response';
import { getUserByToken } from '../utils/auth';

/**
 * 可选鉴权中间件：**默认关闭**，只有 `MOCK_ENFORCE_AUTH=1` 时生效。
 *
 * 为什么需要它：mock 现状是「只有 /api/auth/user 校验 token，其余 50+ 业务端点一律不校验」。
 * 那样本地只能观察到 /auth/user 产生 1002，刷新链路里的
 * 「并发请求共享一次刷新（单飞）」与「业务请求被重放」两条路径**根本跑不出来**。
 * 打开后所有 /api/* 业务端点都会校验，专门用于验证 F-3（见 docs/F3刷新令牌实施方案.md §验证）。
 *
 * 为什么不放在白名单端点：/api/auth/* 整个跳过（login/refresh/logout/exchange 本来就免鉴权），
 * /api/demo 是契约里点名的白名单接口。
 */

/** 免鉴权前缀（与契约 §5.2 公开接口白名单对应） */
const PUBLIC_PREFIXES = ['/api/auth/', '/api/demo'];

export default defineEventHandler(async (event) => {
  if (process.env.MOCK_ENFORCE_AUTH !== '1') return;

  const path = getRequestURL(event).pathname;
  if (!path.startsWith('/api/')) return;
  if (PUBLIC_PREFIXES.some((prefix) => path === prefix.replace(/\/$/, '') || path.startsWith(prefix))) return;

  const auth = getHeader(event, 'authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const found = await getUserByToken(token);
  // 返回即短路，与契约 §4.9 的 1002 一致（token 无效 / 已过期）
  if (!found) return fail('登录已失效', 1002);
});
