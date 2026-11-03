import type { ModuleItem } from '@free-code/types';
import { rendererRequestClient } from '../request';
import { toEnabledStatus, toModuleEnvs, toStringArray, toStringId } from '../normalize';

export namespace ModuleApi {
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

function toModuleItem(module: ModuleApi.ModuleVO): ModuleItem {
  const rawStatus: unknown = module.status;
  return {
    ...module,
    id: toStringId(module.id),
    status: toEnabledStatus(rawStatus),
    styleSetIds: toStringArray(module.styleSetIds),
    envs: toModuleEnvs(module.envs),
    defaultDictScopes: module.defaultDictScopes as unknown as ModuleItem['defaultDictScopes'],
  };
}

export async function getModuleApi(id: string): Promise<ModuleItem | null> {
  const module = await rendererRequestClient.get<ModuleApi.ModuleVO | null>('/modules/detail', { params: { id } });
  return module ? toModuleItem(module) : null;
}
