import { defineEventHandler, getQuery, readBody } from 'h3';
import type { ApiResponse, PageListResult, PageMeta, PageSchema, PageStatus } from '@free-code/types';
import { genId, now, readTable, writeTable } from '../../utils/db';
import { ok } from '../../utils/response';
import { writeLog } from '../../utils/log';

/** 生成空页面 Schema（新建页面用） */
function emptySchema(pageId: string, pageName: string): PageSchema {
  return {
    pageId,
    pageName,
    moduleId: null,
    preview_img: '',
    config: {
      props: { theme: '#0051fc', apiPrefix: '', env: '', timeout: undefined },
      style: {},
      scopeCss: '',
      scopeStyle: {},
      events: [],
      api: { sourceType: 'json', id: '', source: {}, sourceField: '' },
    },
    events: [],
    apis: {},
    variables: [],
    elements: [],
    elementsMap: {},
  };
}

export default defineEventHandler(async (event): Promise<ApiResponse<unknown>> => {
  const method = event.method;

  // GET /api/pages 列表（软删/关键字/状态 + 分页）
  if (method === 'GET') {
    const query = getQuery(event) as { page?: string; pageSize?: string; keyword?: string; status?: string; deleted?: string };
    const all = await readTable<PageMeta>('pages');
    let list = all;
    const deleted = query.deleted === 'true' || query.deleted === '1';
    list = list.filter((page) => (deleted ? !!page.deletedAt : !page.deletedAt));
    if (query.keyword) {
      const keyword = query.keyword.trim();
      list = list.filter((page) => page.name.includes(keyword) || (page.description || '').includes(keyword));
    }
    if (query.status) list = list.filter((page) => page.status === query.status as PageStatus);
    list = list.slice().sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
    const total = list.length;
    const page = Number(query.page || 1);
    const pageSize = Number(query.pageSize || 10);
    const start = (page - 1) * pageSize;
    return ok<PageListResult>({ list: list.slice(start, start + pageSize), total });
  }

  // POST /api/pages 创建空页面（草稿，version=1）
  if (method === 'POST') {
    const body = (await readBody(event)) as { name: string; description?: string; author: string };
    const pages = await readTable<PageMeta>('pages');
    const timestamp = now();
    const pageId = genId('pg');
    const meta: PageMeta = {
      id: pageId,
      name: body.name,
      description: body.description || '',
      status: 'draft',
      version: 1,
      author: body.author,
      preview_img: '',
      createdAt: timestamp,
      updatedAt: timestamp,
      deletedAt: null,
    };
    pages.push(meta);
    await writeTable('pages', pages);
    const schemas = await readTable<{ pageId: string; schema: PageSchema }>('page_schemas');
    schemas.push({ pageId, schema: emptySchema(pageId, body.name) });
    await writeTable('page_schemas', schemas);
    await writeLog({ operator: body.author, action: 'CREATE_PAGE', actionLabel: '创建页面', targetType: 'page', targetId: pageId, detail: body.name });
    return ok<PageMeta>(meta);
  }

  return ok(null);
});
