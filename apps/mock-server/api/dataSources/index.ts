import { defineEventHandler, getQuery, readBody } from 'h3';
import type { ApiResponse, DataSource, DataSourceListResult, DataSourceStatus } from '@free-code/types';
import { genId, now, readTable, writeTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import { writeLog } from '../../utils/log';

export default defineEventHandler(async (event): Promise<ApiResponse<unknown>> => {
  const method = event.method;

  // GET /api/dataSources 列表（关键字/模块/状态 + 分页）
  if (method === 'GET') {
    const query = getQuery(event) as {
      page?: string;
      pageSize?: string;
      keyword?: string;
      moduleId?: string;
      status?: string;
    };
    let list = await readTable<DataSource>('dataSources');

    if (query.keyword) {
      const keyword = query.keyword.trim();
      list = list.filter(
        (dataSource) =>
          dataSource.name.includes(keyword) ||
          dataSource.code.includes(keyword) ||
          (dataSource.description || '').includes(keyword),
      );
    }
    if (query.moduleId) list = list.filter((dataSource) => dataSource.moduleId === query.moduleId);
    if (query.status) list = list.filter((dataSource) => dataSource.status === (query.status as DataSourceStatus));
    list = list.slice().sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
    const total = list.length;
    const page = Number(query.page || 1);
    const pageSize = Number(query.pageSize || 10);
    const start = (page - 1) * pageSize;
    return ok<DataSourceListResult>({ list: list.slice(start, start + pageSize), total });
  }

  // POST /api/dataSources 创建数据源
  if (method === 'POST') {
    const body = (await readBody(event)) as Partial<DataSource> & { operator?: string };
    if (!body.code || !body.name || !body.moduleId) return fail('缺少 code、name 或 moduleId');
    const dataSources = await readTable<DataSource>('dataSources');
    if (dataSources.some((dataSource) => dataSource.code === body.code)) return fail('数据源编码已存在');
    const { operator, ...rest } = body;
    const timestamp = now();
    const dataSource: DataSource = {
      id: genId('ds'),
      ...rest,
      code: rest.code!,
      name: rest.name!,
      moduleId: rest.moduleId!,
      sourceType: rest.sourceType || 'api',
      autoLoad: rest.autoLoad ?? false,
      status: rest.status || 'enabled',
      description: rest.description || '',
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    dataSources.push(dataSource);
    await writeTable('dataSources', dataSources);
    await writeLog({
      operator: body.operator || 'admin',
      action: 'CREATE_DATASOURCE',
      actionLabel: '创建数据源',
      targetType: 'datasource',
      targetId: dataSource.id,
      detail: dataSource.name,
    });
    return ok<DataSource>(dataSource);
  }

  return ok(null);
});
