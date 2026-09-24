import type { RoleItem, UserInfo, UserItem } from '@free-code/types';
import { readTable } from './db';

/**
 * access token 有效期（秒）。默认与后端契约一致，可用 MOCK_ACCESS_TTL 覆盖：
 * 本地验证"过期 → 刷新 → 重放"时压到 20 秒，否则等 15 分钟才看得到。
 */
const ACCESS_TTL = Number(process.env.MOCK_ACCESS_TTL) || 900;

/** 当前 access token 有效期（秒），供 handler 回填 expiresIn */
export function accessTtlSeconds(): number {
  return ACCESS_TTL;
}

/** 由角色列表汇总权限编码；任一角色含 '*' 则视为全量 */
export function computePermissions(roleIds: string[], roles: RoleItem[]): string[] {
  const merged = new Set<string>();
  for (const roleId of roleIds) {
    const role = roles.find((role) => role.id === roleId);
    role?.menuCodes?.forEach((code) => merged.add(code));
  }
  if (merged.has('*')) return ['*'];
  return Array.from(merged);
}

/**
 * 生成伪 token：base64(username).过期时间戳.jti
 * 改造点（原为 base64(username).时间戳，时间戳只写不验）：加 jti 以便刷新时保持不变，
 * 且过期时间**会被校验**——否则本地永远造不出 1002，刷新链路无从验证。
 */
export function signToken(username: string, jti = '', ttlSeconds = ACCESS_TTL): string {
  const expiresAt = Date.now() + ttlSeconds * 1000;
  return [Buffer.from(username).toString('base64'), String(expiresAt), jti].join('.');
}

/** 解析 token；无效或已过期返回 null */
export function parseTokenClaims(token: string): { username: string; expiresAt: number; jti: string } | null {
  try {
    const [rawUsername, rawExpiresAt, jti = ''] = String(token || '').split('.');
    if (!rawUsername || !rawExpiresAt) return null;
    const username = Buffer.from(rawUsername, 'base64').toString();
    const expiresAt = Number(rawExpiresAt);
    if (!username || !Number.isFinite(expiresAt)) return null;
    if (Date.now() > expiresAt) return null; // 过期即无效（与真后端一致）
    return { username, expiresAt, jti };
  } catch {
    return null;
  }
}

/** 从 token 反解 username；无效或已过期返回空串 */
export function parseToken(token: string): string {
  return parseTokenClaims(token)?.username || '';
}

/** 由 token 反查用户 + 权限；无效或已过期返回 null */
export async function getUserByToken(
  token: string,
): Promise<{ user: UserItem; userInfo: UserInfo; permissions: string[]; jti: string } | null> {
  const claims = parseTokenClaims(token);
  if (!claims) return null;
  const users = await readTable<UserItem>('users');
  const roles = await readTable<RoleItem>('roles');
  const user = users.find((user) => user.username === claims.username);
  if (!user) return null;
  return {
    user,
    userInfo: { id: user.id, username: user.username, nickname: user.nickname, roleIds: user.roleIds },
    permissions: computePermissions(user.roleIds, roles),
    jti: claims.jti,
  };
}
