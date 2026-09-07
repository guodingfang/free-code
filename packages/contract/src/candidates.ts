import type { ApiDefinition } from '@free-code/types';
import { candidateKeysOfApi, findRowContainer } from './sample';

/**
 * data-mapping 候选源字段（契约优先、样例兜底）：
 * - 有 contract.responseData → 出参行字段（行容器 items）+ 顶层标量（total 等）作为候选；
 * - 无契约 → 退回样例推断（与第一阶段行为一致）。
 */
export function contractCandidatesOf(def: ApiDefinition | undefined, liveData?: unknown): string[] {
  const c = def?.contract;
  if (c && Array.isArray(c.responseData) && c.responseData.length) {
    if (c.responseIsArray) {
      return c.responseData.map((f) => f.name).filter(Boolean);
    }
    const container = findRowContainer(c.responseData, c.pagination?.listField);
    if (container?.items?.properties) {
      const rowNames = container.items.properties.map((p) => p.name).filter(Boolean);
      const scalars = c.responseData
        .filter((f) => f !== container && f.type !== 'array')
        .map((f) => f.name)
        .filter(Boolean);
      return Array.from(new Set([...rowNames, ...scalars]));
    }
    return c.responseData.map((f) => f.name).filter(Boolean);
  }
  return candidateKeysOfApi(def, liveData);
}
