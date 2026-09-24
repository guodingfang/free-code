import { defineEventHandler, readBody, getQuery } from 'h3';
import type { ApiResponse, StyleSet } from '@free-code/types';
import { genId, now, readTable, writeTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import { writeLog } from '../../utils/log';

export default defineEventHandler(async (event): Promise<ApiResponse<unknown>> => {
  const method = event.method;

  // GET /api/styleSets 样式集列表
  if (method === 'GET') {
    const query = getQuery(event);
    const moduleId = query.moduleId as string | undefined;
    let list = await readTable<StyleSet>('styleSets');
    if (moduleId) {
      // 通过模块的 styleSetIds 过滤（editor 端用，返回数组）
      const modules = await readTable<any>('modules');
      const module = modules.find((module) => module.id === moduleId);
      if (module?.styleSetIds?.length) {
        list = list.filter((styleSet) => module.styleSetIds.includes(styleSet.id));
      } else {
        list = [];
      }
      return ok<StyleSet[]>(list);
    }
    // admin 端列表，返回 { list, total }
    return ok({ list, total: list.length });
  }

  // POST /api/stylesets 新建样式集
  if (method === 'POST') {
    const body = (await readBody(event)) as Partial<StyleSet>;
    if (!body.code?.trim() || !body.name?.trim()) {
      return fail('样式集编码和名称为必填');
    }
    const list = await readTable<StyleSet>('styleSets');
    if (list.some((styleSet) => styleSet.code === body.code!.trim())) {
      return fail('样式集编码已存在');
    }
    const timestamp = now();
    const item: StyleSet = {
      id: genId('style'),
      code: body.code!.trim(),
      name: body.name!.trim(),
      description: body.description?.trim() || '',
      status: body.status || 'enabled',
      tokens: body.tokens || {},
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    list.push(item);
    await writeTable('styleSets', list);
    await writeLog({ operator: 'admin', action: 'CREATE_STYLESET', actionLabel: '创建样式集', targetType: 'styleset', targetId: item.id, detail: item.name });
    return ok<StyleSet>(item);
  }

  return { code: 1, data: null, message: '不支持的请求方法' } as ApiResponse<null>;
});
