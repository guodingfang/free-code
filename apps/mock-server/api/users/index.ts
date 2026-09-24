import { defineEventHandler, getQuery, readBody } from 'h3';
import type { ApiResponse, ListResult, UserItem } from '@free-code/types';
import { genId, now, readTable, writeTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import { writeLog } from '../../utils/log';

type UserCreateInput = {
  username: string;
  nickname: string;
  password: string;
  roleIds: string[];
  status: 1 | 0;
};

export default defineEventHandler(async (event): Promise<ApiResponse<unknown>> => {
  const method = event.method;

  // GET /api/users 列表（关键字/分页，剔除 password）
  if (method === 'GET') {
    const query = getQuery(event) as { keyword?: string; page?: string; pageSize?: string };
    const all = await readTable<UserItem>('users');
    let list = all;
    if (query.keyword) {
      const keyword = query.keyword.trim();
      list = list.filter((user) => user.username.includes(keyword) || user.nickname.includes(keyword));
    }
    const total = list.length;
    const page = Number(query.page || 1);
    const pageSize = Number(query.pageSize || 10);
    const start = (page - 1) * pageSize;
    const pageRows = list.slice(start, start + pageSize).map(({ password: _pwd, ...rest }) => rest);

    // 返回嵌套结构，支持 dataField / configField 字段映射测试
    // dataField='rows'  → 提取用户列表数组
    // configField='extra' → 提取列配置对象
    return ok({
      rows: pageRows,
      total,
      extra: {
        nickname: { visible: true },
        username: { visible: true },
        phone: { visible: false },
        email: { visible: false },
        status: { visible: true },
      },
    });
  }

  // POST /api/users 创建
  if (method === 'POST') {
    const body = (await readBody(event)) as UserCreateInput;
    const users = await readTable<UserItem>('users');
    if (users.some((user) => user.username === body.username)) return fail('用户名已存在');
    const timestamp = now();
    const user: UserItem = { id: genId('u'), ...body, createdAt: timestamp, updatedAt: timestamp };
    users.push(user);
    await writeTable('users', users);
    await writeLog({ operator: body.username, action: 'CREATE_USER', actionLabel: '创建用户', targetType: 'user', targetId: user.id, detail: body.username });
    return ok<UserItem>(user);
  }

  return fail('不支持的请求方法');
});
