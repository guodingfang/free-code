import { get } from 'lodash-es';
import { applyTransforms } from '@free-code/components';
import { resolveExpressions } from '@free-code/utils';
import { buildExpressionContext } from '@free-code/store';
import type { ApiRef } from '@free-code/types';

/**
 * 与 resolveConfig 的 api 注入同口径：sourceField 切片 → 转换规则 → 表达式求值。
 * 属性面板的字段候选必须基于组件真正拿到的数据，否则设置了字段路径后，
 * 下拉里列的还是原始响应结构，选出来的字段对不上。
 */
export function resolveApiPayloadData(
  data: unknown,
  apiRef: Partial<ApiRef> | undefined,
  states: Record<string, any>,
): unknown {
  if (data === undefined || data === null) return data;
  const sliced = apiRef?.sourceField ? get(data, apiRef.sourceField) : data;
  const context = buildExpressionContext(states);
  const transformed =
    Array.isArray(apiRef?.transforms) && apiRef.transforms.length
      ? applyTransforms(sliced, apiRef.transforms, context)
      : sliced;
  return resolveExpressions(transformed, context);
}
