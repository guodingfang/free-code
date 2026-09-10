import { defineEventHandler, readBody } from 'h3';
import type { ApiResponse, UserItem } from '@free-code/types';
import { readTable } from '../../utils/db';
import { ok } from '../../utils/response';

/** 列表返回剔除已删与 password；保留 extra 列配置（供 TablePro dataField/configField 映射测试） */
function sanitize(u: UserItem) {
  const { password: _pw, deletedAt: _del, ...rest } = u as UserItem & { deletedAt?: string | null };
  return rest;
}

/** POST /api/users/list —— 用户列表（关键字/状态/角色 + 分页），返回 { rows, total } */
export default defineEventHandler(async (event): Promise<ApiResponse<{ rows: ReturnType<typeof sanitize>[]; total: number }>> => {
  const body = (await readBody(event).catch(() => ({}))) as {
    keyword?: string;
    status?: string | number;
    roleId?: string;
    page?: number;
    pageSize?: number;
  };
  const page = Number(body.page || 1);
  const pageSize = Number(body.pageSize || 10);
  let list = (await readTable<UserItem>('users')).filter((u) => !u.deletedAt);
  if (body.keyword) {
    const kw = String(body.keyword).trim();
    list = list.filter((u) => u.username.includes(kw) || u.nickname.includes(kw));
  }
  if (body.status !== undefined && body.status !== '') {
    list = list.filter((u) => String(u.status) === String(body.status));
  }
  if (body.roleId) list = list.filter((u) => u.roleIds?.includes(body.roleId));
  const total = list.length;
  const start = (page - 1) * pageSize;
  const rows = list.slice(start, start + pageSize).map(sanitize);
  return ok({
    rows,
    total,
    extra: {
      nickname: { visible: true },
      username: { visible: true },
      phone: { visible: false },
      email: { visible: false },
      status: { visible: true },
    },
  });
});
