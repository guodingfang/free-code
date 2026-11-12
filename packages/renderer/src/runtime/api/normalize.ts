import type { ModuleEnvConfig, ModuleItem } from '@free-code/types';
import { ENV_KEYS } from '@free-code/types';

export {
  asArray,
  normalizeApiDefinitions,
  toEnabledStatus,
  toStringArray,
  toStringId,
} from '@free-code/utils/apiNormalize';

export function toModuleEnvs(raw: unknown): ModuleItem['envs'] {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const record = raw as Record<string, unknown>;
  if (typeof record.baseUrl !== 'string' && typeof record.apiPrefix !== 'string') {
    return record as ModuleItem['envs'];
  }
  const config = record as unknown as ModuleEnvConfig;
  return ENV_KEYS.reduce<ModuleItem['envs']>((envs, key) => {
    envs[key] = config;
    return envs;
  }, {});
}
