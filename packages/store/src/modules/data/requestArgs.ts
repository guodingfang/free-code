import type { ApiArgMode, ApiDefinition, ApiState } from '@free-code/types';
import { resolveExpressions } from '@free-code/utils';
import { mergeSpreadArgs } from '../../utils/apiArgs';
import { buildExpressionContext } from './expressionContext';

/**
 * 接口级请求参数（唯一来源）：`requestArgs`（新）/ `autoLoadParams`（存量）→ 求值 + 展开对象合并。
 *
 * 求值发生在**每次请求发出前**（串行队列里，后面的接口能读到前面接口写入的
 * states / vars）。求值失败不阻断请求：告警后按「无接口级参数」发出，
 * definition.params / body 的静态基础值仍然生效。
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
