import type { RoleItem, UserInfo, UserItem } from '@free-code/types';
import { readTable } from './db';

/** 由角色列表汇总权限编码；任一角色含 '*' 则视为全量 */
export function computePermissions(roleIds: string[], roles: RoleItem[]): string[] {
  const merged = new Set<string>();
  for (const rid of roleIds) {
    const role = roles.find((r) => r.id === rid);
    role?.menuCodes?.forEach((c) => merged.add(c));
  }
  if (merged.has('*')) return ['*'];
  return Array.from(merged);
}

/** 生成伪 token（base64(username).时间戳），与改造前一致 */
export function signToken(username: string): string {
  return Buffer.from(username).toString('base64') + '.' + Date.now();
}

/** 从 token 反解 username */
export function parseToken(token: string): string {
  try {
    return Buffer.from(token.split('.')[0], 'base64').toString();
  } catch {
    return '';
  }
}

/** 由 token 反查用户 + 权限；无效返回 null */
export async function getUserByToken(token: string): Promise<{ user: UserItem; userInfo: UserInfo; permissions: string[] } | null> {
  const username = parseToken(token);
  if (!username) return null;
  const users = await readTable<UserItem>('users');
  const roles = await readTable<RoleItem>('roles');
  const user = users.find((u) => u.username === username);
  if (!user) return null;
  return {
    user,
    userInfo: { id: user.id, username: user.username, nickname: user.nickname, roleIds: user.roleIds },
    permissions: computePermissions(user.roleIds, roles),
  };
}
