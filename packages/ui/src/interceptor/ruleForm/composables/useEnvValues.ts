import { computed, ref, type ComputedRef, type Ref } from 'vue';
import type { EnvKey } from '@free-code/types';
import { envOverrideKeys, hasValueField, storageExpr, type StorageRef, type ValueSource } from '../../ruleMeta';
import { freshStorage, type EnvDraftEntry } from '../constants';
import { buildEnvDraft } from '../utils';
import type { RuleDraftApi } from './useRuleDraft';

export interface EnvValuesApi {
  envExpanded: Ref<boolean>;
  envDraft: Ref<Record<EnvKey, EnvDraftEntry>>;
  showEnvValues: ComputedRef<boolean>;
  envKeys: ComputedRef<EnvKey[]>;
  toggleEnvExpanded: () => void;
  setEnvValue: (env: EnvKey, text: string) => void;
  syncEnvStorage: (env: EnvKey) => void;
  setEnvSource: (env: EnvKey, next: ValueSource) => void;
  patchEnvStorage: (env: EnvKey, patch: Partial<StorageRef>) => void;
  resetEnvValue: (env: EnvKey) => void;
}

/**
 * 分环境取值（valueByEnv）的表单态。
 *
 * 普通规则覆盖 value，fail 覆盖 message；都没配置的环境回落到主值。
 * 每个环境独立选「值来源」：常量 / 表达式 / 存储 —— 所以 dev 可以是常量、
 * prd 从 localStorage 拿，都落在同一份文本里（存储串仍是 {{ }} 表达式，运行时照常求值）。
 */
export function useEnvValues(draft: RuleDraftApi): EnvValuesApi {
  /** 已有覆盖时自动展开，否则默认收起（不占版面） */
  const envExpanded = ref(false);
  /** 每个环境的「值来源」表单态（常量 / 表达式 / 存储），随打开时按文本反推 */
  const envDraft = ref<Record<EnvKey, EnvDraftEntry>>(buildEnvDraft(draft.draft.value));

  draft.registerReset((reason) => {
    // 打开弹窗 → 按已有覆盖决定是否展开；切换操作类型不改展开态（与拆分前一致）
    if (reason === 'open') envExpanded.value = envOverrideKeys(draft.draft.value.valueByEnv).length > 0;
    envDraft.value = buildEnvDraft(draft.draft.value);
  });

  const showEnvValues = computed(() => hasValueField(draft.draft.value.op) || draft.draft.value.op === 'fail');
  const envKeys = computed(() => envOverrideKeys(draft.draft.value.valueByEnv));
  const toggleEnvExpanded = () => (envExpanded.value = !envExpanded.value);

  /** 写入 / 清除某环境的覆盖值（空文本 = 继承默认值，不落键） */
  const setEnvValue = (env: EnvKey, text: string) => {
    if (text) draft.draft.value.valueByEnv[env] = text;
    else delete draft.draft.value.valueByEnv[env];
  };
  /** 存储控件 → 值文本；key 为空即视为「不覆盖」 */
  const syncEnvStorage = (env: EnvKey) => {
    const { storage } = envDraft.value[env];
    setEnvValue(env, storage.key.trim() ? storageExpr(storage) : '');
  };
  /** 切换某环境的值来源；切到存储时按存储控件重建文本（与主值同一套语义） */
  const setEnvSource = (env: EnvKey, next: ValueSource) => {
    envDraft.value[env].source = next;
    if (next === 'storage') syncEnvStorage(env);
  };
  const patchEnvStorage = (env: EnvKey, patch: Partial<StorageRef>) => {
    envDraft.value[env].storage = { ...envDraft.value[env].storage, ...patch };
    syncEnvStorage(env);
  };
  const resetEnvValue = (env: EnvKey) => {
    envDraft.value[env] = { source: 'const', storage: freshStorage() };
    setEnvValue(env, '');
  };

  return {
    envExpanded,
    envDraft,
    showEnvValues,
    envKeys,
    toggleEnvExpanded,
    setEnvValue,
    syncEnvStorage,
    setEnvSource,
    patchEnvStorage,
    resetEnvValue,
  };
}
