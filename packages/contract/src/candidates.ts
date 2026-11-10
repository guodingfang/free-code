import type { ApiDefinition } from '@free-code/types';
import { candidateKeysOfApi, findRowContainer } from './sample';

/**
 * data-mapping 候选：契约优先（行字段 + 顶层标量），无契约退回样例推断。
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
