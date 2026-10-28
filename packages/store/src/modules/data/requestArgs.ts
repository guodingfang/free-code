import type { ApiArgMode, ApiDefinition, ApiState } from '@free-code/types';
import { resolveExpressions } from '@free-code/utils';
import { mergeSpreadArgs } from '../../utils/apiArgs';
import { buildExpressionContext } from './expressionContext';

/**
 * 接口级参数：`requestArgs`（新）/ `autoLoadParams`（存量）求值后展开合并。
 * 每次请求前求值（串行队列里后置接口可读到前面的 states/vars）；求值失败仅告警，
 * 退回静态 definition.params / body。
 */
export function evaluateRequestArgs(
  definition: ApiDefinition,
  states: Record<string, ApiState>,
): { args?: Record<string, any>; argModes?: Record<string, ApiArgMode> } | null {
  if (definition.sourceType !== 'api') return null;
  const raw = definition.requestArgs ?? definition.autoLoadParams;
  if (!raw) return null;
  try {
    const evaluated = resolveExpressions(raw, buildExpressionContext(states));
    return mergeSpreadArgs(evaluated);
  } catch (error) {
    console.warn(`[DataEngine] 数据源 ${definition.name || definition.id} 请求参数求值失败，已忽略接口级参数:`, error);
    return null;
  }
}
