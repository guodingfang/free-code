import { defineEventHandler, getRouterParams, readBody } from 'h3';
import type { ApiResponse, ComponentAsset, ComponentStatus } from '@free-code/types';
import { now, readTable, writeTable } from '../../utils/db';
import { ok, fail } from '../../utils/response';
import { writeLog } from '../../utils/log';

/** 合法状态迁移：draft→published / published→offline / offline→published / published|offline→deprecated；deprecated 为终态 */
const TRANSITIONS: Record<ComponentStatus, ComponentStatus[]> = {
  draft: ['published', 'deprecated'],
  published: ['offline', 'deprecated'],
  offline: ['published', 'deprecated'],
  deprecated: [],
};

/** 状态迁移 → 审计动作（仅记录真正发生了迁移的） */
const TRANSITION_LOG: Record<string, [string, string]> = {
  'draft→published': ['PUBLISH_COMPONENT', '发布组合组件'],
  'offline→published': ['PUBLISH_COMPONENT', '发布组合组件'],
  'published→offline': ['OFFLINE_COMPONENT', '下线组合组件'],
  'published→deprecated': ['DEPRECATE_COMPONENT', '废弃组合组件'],
  'offline→deprecated': ['DEPRECATE_COMPONENT', '废弃组合组件'],
};

export default defineEventHandler(async (event): Promise<ApiResponse<unknown>> => {
  const { id } = getRouterParams(event);
  const components = await readTable<ComponentAsset>('components');
  const index = components.findIndex((component) => component.id === id);
  if (index === -1) return fail('组合组件不存在', 404);
  const current = components[index];

  const method = event.method;

  // GET /api/components/:id 详情（含 content）
  if (method === 'GET') {
    return ok<ComponentAsset>(current);
  }

  // PUT /api/components/:id 更新元数据 / content / 状态（状态机校验，publish 时 version+1）
  if (method === 'PUT') {
    const body = (await readBody(event)) as Partial<ComponentAsset> & { operator?: string };
    const operator = body.operator || 'admin';
    if (body.code && body.code !== current.code && components.some((component) => component.code === body.code)) {
      return fail('组件编码已存在');
    }

    const updated: ComponentAsset = { ...current };
    if (body.code) updated.code = body.code;
    if (body.name) updated.name = body.name;
    if (body.description !== undefined) updated.description = body.description;
    if (body.visibility) updated.visibility = body.visibility;
    if (body.content) updated.content = body.content;

    let statusChanged = false;
    if (body.status && body.status !== current.status) {
      if (!TRANSITIONS[current.status].includes(body.status)) {
        return fail(`不允许从 ${current.status} 迁移到 ${body.status}`);
      }
      updated.status = body.status;
      statusChanged = true;
      if (body.status === 'published') updated.version = (current.version || 1) + 1;
    }

    updated.updatedAt = now();
    components[index] = updated;
    await writeTable('components', components);

    let action = 'UPDATE_COMPONENT';
    let actionLabel = '更新组合组件';
    if (statusChanged) {
      const pair = TRANSITION_LOG[`${current.status}→${updated.status}`];
      if (pair) {
        [action, actionLabel] = pair;
      }
    }
    await writeLog({ operator, action, actionLabel, targetType: 'component', targetId: id, detail: updated.name });
    return ok<ComponentAsset>(updated);
  }

  // DELETE /api/components/:id（published 拒绝删除，须先下线）
  if (method === 'DELETE') {
    if (current.status === 'published') return fail('已发布组件不可删除，请先下线');
    const body = (await readBody(event).catch(() => ({}))) as { operator?: string };
    const [removed] = components.splice(index, 1);
    await writeTable('components', components);
    await writeLog({
      operator: body.operator || 'admin',
      action: 'DELETE_COMPONENT',
      actionLabel: '删除组合组件',
      targetType: 'component',
      targetId: id,
      detail: removed.name,
    });
    return ok(null);
  }

  return ok(null);
});
