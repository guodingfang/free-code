import { ENV_KEYS, type EnvKey } from '@free-code/types';
import { parseStorageExpr, type EditableRow } from '../ruleMeta';
import { freshStorage, type EnvDraftEntry } from './constants';

/** 按落盘文本反推每个环境的值来源（与主 value 判定一致）；解析失败时原文保留，不丢内容 */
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
