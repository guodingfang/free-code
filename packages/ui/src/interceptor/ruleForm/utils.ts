import { ENV_KEYS, type EnvKey } from '@free-code/types';
import { parseStorageExpr, type EditableRow } from '../ruleMeta';
import { freshStorage, type EnvDraftEntry } from './constants';

/**
 * 按已落盘文本反推每个环境的值来源（与主 value 的判定完全一致）：
 * 存储表达式 → storage；含 {{ }} → expr；其余 → const。
 * 反推不出存储形状时文本原样保留，只是显示成 expr / const，不会丢内容。
 */
export function buildEnvDraft(row: EditableRow): Record<EnvKey, EnvDraftEntry> {
  const result = {} as Record<EnvKey, EnvDraftEntry>;
  ENV_KEYS.forEach((env) => {
    const text = row.valueByEnv[env];
    const parsed = text ? parseStorageExpr(text) : null;
    result[env] = parsed
      ? { source: 'storage', storage: parsed }
      : { source: text && text.includes('{{') ? 'expr' : 'const', storage: freshStorage() };
  });
  return result;
}
