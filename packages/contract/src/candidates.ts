import type { ApiDefinition } from '@free-code/types';
import { candidateKeysOfApi, findRowContainer } from './sample';

/**
 * data-mapping 候选源字段（契约优先、样例兜底）：
 * - 有 contract.responseData → 出参行字段（行容器 items）+ 顶层标量（total 等）作为候选；
 * - 无契约 → 退回样例推断（与第一阶段行为一致）。
 */
export function contractCandidatesOf(definition: ApiDefinition | undefined, liveData?: unknown): string[] {
  const contract = definition?.contract;
  if (contract && Array.isArray(contract.responseData) && contract.responseData.length) {
    if (contract.responseIsArray) {
      return contract.responseData.map((field) => field.name).filter(Boolean);
    }
    const container = findRowContainer(contract.responseData, contract.pagination?.listField);
    if (container?.items?.properties) {
      const rowNames = container.items.properties.map((property) => property.name).filter(Boolean);
      const scalars = contract.responseData
        .filter((field) => field !== container && field.type !== 'array')
        .map((field) => field.name)
        .filter(Boolean);
      return Array.from(new Set([...rowNames, ...scalars]));
    }
    return contract.responseData.map((field) => field.name).filter(Boolean);
  }
  return candidateKeysOfApi(definition, liveData);
}
