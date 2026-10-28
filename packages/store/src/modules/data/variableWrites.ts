import type { ApiDefinition, RuntimeSelfCheckProbe, VariableWriteRule } from '@free-code/types';
import { get, toPath } from 'lodash-es';
import { useVariableStore } from '../variable';

/**
 * 接口返回数据 → 页面变量（`load` 成功路径上的副作用）。
 *
 * 支持字段级映射（variableWrites，可多条）；旧的 writeToVariable/variableName 等价于
 * 唯一一条「整体写入」规则。写入失败只告警 + 记探针，绝不抛错 —— 变量写入不能污染
 * apiState.error。
 */

export interface ApplyVariableWritesInput {
  apiId: string;
  definition: ApiDefinition;
  /** 已解包 + 后置拦截器加工后的数据（与组件消费到的数据同源） */
  data: any;
  /** 运行时自检探针；平时为 null */
  probe?: RuntimeSelfCheckProbe | null;
}

/** 生效的写入规则：variableWrites 优先，缺省回落到旧字段 */
export function resolveVariableWriteRules(definition: ApiDefinition): VariableWriteRule[] {
  if (definition.variableWrites?.length) return definition.variableWrites;
  if (definition.writeToVariable && definition.variableName?.trim()) {
    return [{ variable: definition.variableName.trim() }];
  }
  return [];
}

export function applyVariableWrites({ apiId, definition, data, probe }: ApplyVariableWritesInput): void {
  const writeRules = resolveVariableWriteRules(definition);
  if (!writeRules.length || data === undefined) return;
  const variableStore = useVariableStore();
  writeRules.forEach((rule) => {
    const variable = (rule.variable || '').trim();
    if (!variable) return;
    try {
      // source 留空 = 整个 data；target 留空 = 覆盖整个变量
      const value = rule.source ? get(data, rule.source) : data;
      // 源字段缺失（undefined）不覆盖：宁可不写，也不要把变量已有值冲成 undefined
      if (value === undefined) {
        if (probe) {
          probe.variableWrites.push({
            apiId,
            variable,
            target: rule.target,
            outcome: 'skipped',
            message: rule.source ? `源字段 ${rule.source} 不存在或为 undefined` : '接口没有返回数据',
          });
        }
        return;
      }
      const targetPath = rule.target ? toPath(rule.target) : [];
      variableStore.setValue(targetPath.length ? [variable, ...targetPath] : variable, value);
    } catch (error) {
      if (probe) {
        probe.variableWrites.push({
          apiId,
          variable,
          target: rule.target,
          outcome: 'failed',
          message: error instanceof Error ? error.message : String(error),
        });
      }
      console.warn(`[DataEngine] 变量写入失败 (${variable}${rule.target ? `.${rule.target}` : ''}):`, error);
    }
  });
}
