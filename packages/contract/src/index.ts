export type { ApiContract, ContractField, ContractParam, FieldOrigin } from '@free-code/types';
export type { ConsumedPoint } from './types';

// 样例推断（含候选字段兜底 / 信封解包 / 行容器定位）
export {
  payloadOfApi,
  candidateRowKeys,
  candidateKeysOfApi,
  inferSampleResponse,
  findRowContainer,
  scalarTypeOf,
  isPlainObject,
  type SampleResponseShape,
} from './sample';

// 组件消费扫描（consumed 通道）
export { scanConsumedPoints, scanConsumedOfApi } from './consume';

// 三通道合并
export {
  mergeContract,
  inferRequestParams,
  ctxOf,
  type MergeContext,
  type MergeContractInput,
  type MergeContractResult,
} from './merge';

// 契约优先候选
export { contractCandidatesOf } from './candidates';

// OpenAPI 3 导出（Milestone C）
export { buildOpenApi3, fieldSchema, type BuildOpenApiOptions, type JsonSchema } from './openapi';
