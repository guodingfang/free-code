import { defineEventHandler, readBody, getRouterParam } from 'h3';
import { readTable, writeTable, now } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import type { ComponentConfigItem } from '@free-code/types';
import { writeLog } from '../../utils/log';

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')!;
  const list = await readTable<ComponentConfigItem>('componentConfigs');
  const index = list.findIndex((componentConfig) => componentConfig.id === id);

  if (index === -1) return fail('组件配置不存在');
  const oldItem = { ...list[index] };

  if (event.method === 'GET') {
    return ok(oldItem);
  }

  if (event.method === 'PUT') {
    const body = await readBody<Partial<ComponentConfigItem>>(event);

    list[index] = {
      ...list[index],
      ...body,
      id: oldItem.id,
      type: oldItem.type,
      updatedAt: now(),
    };
    await writeTable('componentConfigs', list);
    await writeLog({
      operator: 'admin',
      action: 'UPDATE_CC',
      actionLabel: '更新组件配置',
      targetType: 'componentConfigs',
      targetId: id,
      detail: list[index].type,
    });
    return ok(list[index]);
  }

  if (event.method === 'DELETE') {
    list.splice(index, 1);
    await writeTable('componentConfigs', list);
    await writeLog({
      operator: 'admin',
      action: 'DELETE_CC',
      actionLabel: '删除组件配置',
      targetType: 'componentConfigs',
      targetId: id,
      detail: oldItem.type,
    });
    return ok({ deleted: true });
  }
});
