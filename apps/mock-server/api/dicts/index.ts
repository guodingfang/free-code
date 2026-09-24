import { defineEventHandler, getQuery, readBody } from 'h3';
import type { ApiResponse, DictItem, DictListResult } from '@free-code/types';
import { genId, now, readTable, writeTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import { writeLog } from '../../utils/log';

export default defineEventHandler(async (event): Promise<ApiResponse<unknown>> => {
  const method = event.method;

  // GET /api/dicts 列表（关键字/模块 + 分页）
  if (method === 'GET') {
    const query = getQuery(event) as {
      page?: string;
      pageSize?: string;
      keyword?: string;
      moduleId?: string;
      dictType?: string;
    };
    let list = await readTable<DictItem>('dicts');
    // dictType 精确拉取（运行时字典引用：返回该字典单条，含 items）
    if (query.dictType) {
      const dict = list.find((item) => item.dictType === query.dictType);
      return ok<DictListResult>({ list: dict ? [dict] : [], total: dict ? 1 : 0 });
    }
    if (query.keyword) {
      const keyword = query.keyword.trim();
      list = list.filter(
        (dict) =>
          dict.dictType.includes(keyword) ||
          dict.dictTypeName.includes(keyword) ||
          (dict.remark || '').includes(keyword),
      );
    }
    // moduleId 为空查全局；传 'all' 查全部；传具体 id 查该模块 + 全局
    if (query.moduleId && query.moduleId !== 'all') {
      list = list.filter((dict) => !dict.moduleId || dict.moduleId === query.moduleId);
    }
    list = list.slice().sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
    const total = list.length;
    const page = Number(query.page || 1);
    const pageSize = Number(query.pageSize || 10);
    const start = (page - 1) * pageSize;
    return ok<DictListResult>({ list: list.slice(start, start + pageSize), total });
  }

  // POST /api/dicts 创建字典类型
  if (method === 'POST') {
    const body = (await readBody(event)) as Partial<DictItem> & { operator?: string };
    if (!body.dictType || !body.dictTypeName) return fail('缺少 dictType 或 dictTypeName');
    const dicts = await readTable<DictItem>('dicts');
    if (dicts.some((dict) => dict.dictType === body.dictType)) return fail('字典类型已存在');
    const timestamp = now();
    const dict: DictItem = {
      id: genId('dict'),
      dictType: body.dictType,
      dictTypeName: body.dictTypeName,
      moduleId: body.moduleId ?? null,
      items: body.items || [],
      remark: body.remark || '',
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    dicts.push(dict);
    await writeTable('dicts', dicts);
    await writeLog({ operator: body.operator || 'admin', action: 'CREATE_DICT', actionLabel: '创建字典', targetType: 'dict', targetId: dict.id, detail: dict.dictTypeName });
    return ok<DictItem>(dict);
  }

  return ok(null);
});
