import { get } from 'lodash-es';
import { applyTransforms } from '@free-code/components/core';
import { resolveExpressions } from '@free-code/utils';
import { buildExpressionContext } from '@free-code/store';
import type { ApiRef } from '@free-code/types';

/**
 * 与 resolveConfig 的 api 注入同口径（sourceField → transforms → 表达式），供属性面板字段候选。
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
