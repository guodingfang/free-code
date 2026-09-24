import type { ModuleItem } from '@free-code/types';
import { requestClient } from '@/api/request';
import { toEnabledStatus, toStringArray, toStringId } from '../normalize';

export namespace ModuleApi {
  /**
   * 后端 ModuleVO（快照 #/components/schemas/ModuleVO）里 renderer 用得到的字段。
   *
   * `id` 声明成 `number | string`（规格里是 integer）与编辑器那份一致 —— 入口 `toStringId` 收成
   * 域类型的 string；`status` 是 integer、`styleSetIds` 是 `number[]`（Long 可能序列化成字符串）。
   * `envs` / `defaultDictScopes` 在快照里是裸 `object`（无内部契约），原样透传。
   */
  export interface ModuleVO {
    id: number | string;
    code: string;
    name: string;
    description: string;
    status: number;
    leader: string;
    icon: string;
    envs: Record<string, unknown>;
    styleSetIds: Array<number | string>;
    defaultDictScopes: Record<string, unknown>;
    createdAt: string;
    updatedAt: string;
  }
}

/**
 * ModuleVO → 域类型 ModuleItem。
 *
 * renderer 实际只消费 `styleSetIds`，其余字段照样收敛 —— 返回类型既然声明成 `ModuleItem`，
 * 就得真的满足它，而不是靠 `as` 蒙过去（`status` 留成 integer、`styleSetIds` 留成 number[]
 * 都会是「类型说是 string，运行时不是」那种更难查的坑）。
 *
 * `envs` / `defaultDictScopes` 是快照里没有内部契约的裸 object：**原样透传，不在边界猜结构**
 * （与 `apps/editor/src/api/modules/dataSource.ts`、`apps/admin/src/api/modules/module.ts` 同款）。
 */
function toModuleItem(module: ModuleApi.ModuleVO): ModuleItem {
  const rawStatus: unknown = module.status;
  return {
    ...module,
    id: toStringId(module.id),
    status: toEnabledStatus(rawStatus),
    styleSetIds: toStringArray(module.styleSetIds),
    envs: (module.envs ?? {}) as ModuleItem['envs'],
    defaultDictScopes: module.defaultDictScopes as unknown as ModuleItem['defaultDictScopes'],
  };
}

/** 读取模块详情（渲染器只用 `styleSetIds`）。`null` = 后端没给数据（含业务失败） */
export async function getModuleApi(id: string): Promise<ModuleItem | null> {
  const module = await requestClient.get<ModuleApi.ModuleVO | null>('/modules/detail', { params: { id } });
  return module ? toModuleItem(module) : null;
}
