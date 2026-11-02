import type { ModuleItem } from '@free-code/types';
import { rendererRequestClient } from '../../request';
import { toEnabledStatus, toStringArray, toStringId } from '../../normalize';

export namespace ModuleApi {
  /**
   * 后端 ModuleVO 中 renderer 用得到的字段：id 为 integer、status 为 integer、
   * styleSetIds 是 number[]（Long 可能序列化成字符串）；envs/defaultDictScopes 是裸 object，原样透传。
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
 * 返回类型声明为 ModuleItem 就必须真的满足它：status/styleSetIds 不收敛会是
 * 「类型说 string、运行时不是」的坑；裸 object 字段原样透传不猜结构。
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

/** null = 后端没给数据（含业务失败） */
export async function getModuleApi(id: string): Promise<ModuleItem | null> {
  const module = await rendererRequestClient.get<ModuleApi.ModuleVO | null>('/modules/detail', { params: { id } });
  return module ? toModuleItem(module) : null;
}
