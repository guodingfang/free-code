import { get, set, toPath } from 'lodash-es';
import { usePageStore } from '@free-code/store';
import type { ApiDefinition, VariableWriteRule } from '@free-code/types';
import { resolveVariableWrites, variableSeedOf } from '@/components/VariableWriteEditor';

export interface ApiVariableWritesOptions {
  data: () => ApiDefinition | null;
  responseSample: () => unknown;
  writes: () => VariableWriteRule[];
}

/** 把「返回数据写入页面变量」的字段级映射落到 definition，并按样例补建目标变量 */
export function useApiVariableWrites(options: ApiVariableWritesOptions): {
  applyVariableWrites: (definition: ApiDefinition) => void;
} {
  const pageStore = usePageStore();

  /**
   * - 有规则：写 `variableWrites`，并清掉旧的两个单变量字段（存量迁移）
   * - 无规则：移除 `variableWrites`（清空即不再写入）
   * - 目标变量不存在时按来源样例的结构自动创建（已存在的变量不覆盖）
   *
   * 多条规则写同一个变量时，字段规则合进同一份默认值结构（如 obj.page / obj.pageSize → { page, pageSize }），
   * 整体写入规则按顺序覆盖，与运行时「后写覆盖先写」一致。
   */
  const applyVariableWrites = (definition: ApiDefinition) => {
    // reference：出参归属模块、字段只读，definition 已由模块快照克隆，原样保留即可（不因表单状态误删）
    if (options.data()?.source?.mode === 'reference') return;
    const rules = resolveVariableWrites(options.writes());
    delete definition.writeToVariable;
    delete definition.variableName;
    if (!rules.length) {
      delete definition.variableWrites;
      return;
    }
    definition.variableWrites = rules;
    const sample = options.responseSample();
    const seeds = new Map<string, { type: 'string' | 'number' | 'boolean' | 'object'; defaultValue: any }>();
    rules.forEach((rule) => {
      const sourceValue = rule.source ? get(sample, rule.source) : sample;
      const seed = variableSeedOf(sourceValue);
      if (!rule.target) {
        seeds.set(rule.variable, seed);
        return;
      }
      const current = seeds.get(rule.variable) ?? { type: 'object' as const, defaultValue: {} };
      if (current.defaultValue === null || typeof current.defaultValue !== 'object') {
        current.defaultValue = {};
        current.type = 'object';
      }
      set(current.defaultValue, toPath(rule.target), seed.defaultValue);
      seeds.set(rule.variable, current);
    });
    seeds.forEach((seed, variableName) => {
      if ((pageStore.variables || []).some((variable) => variable.name === variableName)) return;
      pageStore.upsertVariable({
        name: variableName,
        type: seed.type,
        defaultValue: seed.defaultValue,
        description: `由接口「${definition.name}」返回数据自动创建`,
      });
    });
  };

  return { applyVariableWrites };
}
