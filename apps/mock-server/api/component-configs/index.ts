import { defineEventHandler, getQuery, readBody } from 'h3';
import { readTable, writeTable, genId, now } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import type { ComponentConfigItem } from '@free-code/types';
import { writeLog } from '../../utils/log';

export default defineEventHandler(async (event) => {
  if (event.method === 'GET') {
    const query = getQuery(event);
    const list = await readTable<ComponentConfigItem>('componentConfigs');

    const source = query.source as string;
    const groupName = query.groupName as string;
    const disabled = query.disabled as string;

    let filtered = list;
    if (source) filtered = filtered.filter((componentConfig) => componentConfig.source === source);
    if (groupName) filtered = filtered.filter((componentConfig) => componentConfig.groupName === groupName);
    if (disabled === 'true') filtered = filtered.filter((componentConfig) => componentConfig.disabled);
    else if (disabled === 'false') filtered = filtered.filter((componentConfig) => !componentConfig.disabled);

    filtered.sort((left, right) => {
      if (left.groupName !== right.groupName) return (left.groupName || '').localeCompare(right.groupName || '');
      return left.sort - right.sort;
    });

    return ok(filtered);
  }

  if (event.method === 'POST') {
    const body = await readBody<Partial<ComponentConfigItem>>(event);
    if (!body.type) return fail('type 不能为空');

    const list = await readTable<ComponentConfigItem>('componentConfigs');

    if (list.some((componentConfig) => componentConfig.type === body.type)) return fail('该 type 已存在');

    const item: ComponentConfigItem = {
      id: genId('cc'),
      type: body.type,
      source: body.source || 'custom',
      name: body.name || body.type,
      groupName: body.groupName || '',
      sort: body.sort ?? list.length,
      disabled: body.disabled ?? false,
      childTypes: body.childTypes ?? null,
      remoteUrl: body.remoteUrl,
      remoteCssUrl: body.remoteCssUrl,
      override: body.override,
      createdAt: now(),
      updatedAt: now(),
    };

    list.push(item);
    await writeTable('componentConfigs', list);
    await writeLog({
      operator: 'admin',
      action: 'CREATE',
      actionLabel: '新增组件配置',
      targetType: 'componentConfigs',
      targetId: item.id,
      detail: `新增 ${item.source} 组件配置：${item.type}`,
    });

    return ok(item);
  }
});
