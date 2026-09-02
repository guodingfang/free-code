import { defineEventHandler, getQuery, readBody } from 'h3';
import type { ApiResponse, StyleSet, StyleSetListResult, StyleSetStatus } from '@free-code/types';
import { genId, now, readTable, writeTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import { writeLog } from '../../utils/log';

export default defineEventHandler(async (event): Promise<ApiResponse<unknown>> => {
  const method = event.method;

  // GET /api/styleSets 列表（关键字/状态 + 分页；额外 ids=逗号分隔 → 按输入顺序返回指定集合、不分页）
  if (method === 'GET') {
    const query = getQuery(event) as {
      page?: string;
      pageSize?: string;
      keyword?: string;
      status?: string;
      ids?: string;
    };
    let list = await readTable<StyleSet>('styleSets');

    if (query.ids) {
      const ids = query.ids.split(',').map((s) => s.trim()).filter(Boolean);
      const byId = new Map(list.map((s) => [s.id, s]));
      const ordered = ids.map((id) => byId.get(id)).filter((s): s is StyleSet => !!s);
      return ok<StyleSetListResult>({ list: ordered, total: ordered.length });
    }

    if (query.keyword) {
      const kw = query.keyword.trim();
      list = list.filter((s) => s.name.includes(kw) || s.code.includes(kw) || (s.description || '').includes(kw));
    }
    if (query.status) list = list.filter((s) => s.status === (query.status as StyleSetStatus));
    list = list.slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const total = list.length;
    const page = Number(query.page || 1);
    const pageSize = Number(query.pageSize || 10);
    const start = (page - 1) * pageSize;
    return ok<StyleSetListResult>({ list: list.slice(start, start + pageSize), total });
  }

  // POST /api/styleSets 创建样式集
  if (method === 'POST') {
    const body = (await readBody(event)) as Partial<StyleSet> & { operator?: string };
    if (!body.code || !body.name) return fail('缺少 code 或 name');
    const styleSets = await readTable<StyleSet>('styleSets');
    if (styleSets.some((s) => s.code === body.code)) return fail('样式集编码已存在');
    const t = now();
    const styleSet: StyleSet = {
      id: genId('style'),
      code: body.code,
      name: body.name,
      description: body.description || '',
      status: body.status || 'enabled',
      tokens: body.tokens || {},
      createdAt: t,
      updatedAt: t,
    };
    styleSets.push(styleSet);
    await writeTable('styleSets', styleSets);
    await writeLog({
      operator: body.operator || 'admin',
      action: 'CREATE_STYLESET',
      actionLabel: '创建样式集',
      targetType: 'styleset',
      targetId: styleSet.id,
      detail: styleSet.name,
    });
    return ok<StyleSet>(styleSet);
  }

  return ok(null);
});
