import type { ApiDefinition, ContractField } from '@free-code/types';

/**
 * 从 ApiDefinition / 运行时快照推导「可被消费的源字段」候选 / 契约出参样例结构。
 * 契约优先、样例兜底：有 contract 时用契约候选（candidates.ts），无契约时用这里的样例推断。
 *
 * 取值优先级：liveData(运行时) → mockData → static data（带 result.data 信封时解包络）。
 * `useMock === true` 时 mock 是显式数据源：优先于 liveData，且按运行时口径**整份当数据体**
 *（不再尝试解 result.data 信封）。
 */

/** 判定一个对象是否是「纯数据对象」 */
export function isPlainObject(value: unknown): value is Record<string, any> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

/** JS 标量值 → 契约类型（integer 单独区分；非标量统一 string 兜底） */
export type ScalarContractType = 'string' | 'number' | 'integer' | 'boolean';
export function scalarTypeOf(value: unknown): ScalarContractType {
  if (typeof value === 'number') return Number.isInteger(value) ? 'integer' : 'number';
  if (typeof value === 'boolean') return 'boolean';
  return 'string';
}

/**
 * 解出接口响应的数据载荷：
 * - sourceType='static' → definition.data 即载荷；
 * - sourceType='api' → 优先 mockData；若带 result.data 且 mockData 是信封（含该路径）则解包络；
 *   否则退回原始值。`useMock === true` 时 mockData 已是数据体，直接整份返回。
 * 运行时数据由调用方经 liveData 传入并优先（编辑态下接口可能已真实加载）。
 */
export function payloadOfApi(definition: ApiDefinition | undefined, liveData?: unknown): unknown {
  const forcedMock =
    definition?.sourceType === 'api' && definition.useMock === true && definition.mockData !== undefined;
  if (liveData !== undefined && !forcedMock) return liveData;
  if (!definition) return undefined;
  if (definition.sourceType === 'static') return definition.data;
  if (definition.mockData !== undefined) {
    const raw: unknown = definition.mockData;
    // 强制 mock 与运行时 load 同口径：mock 即「已解信封」的数据体，不再二次解包
    if (forcedMock) return raw;
    const dataPath = definition.result?.data;
    if (dataPath && isPlainObject(raw)) {
      const unwrapped = raw[dataPath];
      if (unwrapped !== undefined) return unwrapped;
    }
    return raw;
  }
  return undefined;
}

/** 取「一行」对象键：数据行的可消费字段。数组元素或数组项对象，均取第一层对象键。 */
function rowKeysOfOne(row: unknown): string[] {
  if (!isPlainObject(row)) return [];
  return Object.keys(row).filter((key) => {
    const value = row[key];
    // 嵌套对象/数组不作为行级标量字段（对象里还能继续下钻，此处不展开）
    return value === null || typeof value !== 'object';
  });
}

/**
 * 载荷 → 候选源字段集合（样例兜底 / data-mapping resolved 用）。
 * - 顶层是数组 → 数组元素对象键（行字段）；
 * - 顶层是对象 → 值为「对象数组」的键的数组项键（如 data.list 的行字段）+ 顶层标量键
 *   （如分页 total / 单值 dataField 之外），避免把包裹键本身当字段。
 */
export function candidateRowKeys(payload: unknown): string[] {
  if (!payload) return [];
  const keys = new Set<string>();
  if (Array.isArray(payload)) {
    rowKeysOfOne(payload[0]).forEach((key) => keys.add(key));
    return Array.from(keys);
  }
  if (isPlainObject(payload)) {
    Object.keys(payload).forEach((key) => {
      const value = payload[key];
      if (Array.isArray(value)) {
        rowKeysOfOne(value[0]).forEach((rowKey) => keys.add(rowKey));
      } else if (value === null || typeof value !== 'object') {
        keys.add(key);
      }
    });
  }
  return Array.from(keys);
}

/** 便捷组合：给定 definition 与运行时数据，返回候选字段数组（可能为空）。 */
export function candidateKeysOfApi(definition: ApiDefinition | undefined, liveData?: unknown): string[] {
  return candidateRowKeys(payloadOfApi(definition, liveData));
}

// ===== 契约出参样例结构推断（origin='sample'）=====

/** 样例是否「可展示为示例值」（跳过 null / 空串等噪音） */
const hasExample = (value: unknown): boolean => value !== null && value !== undefined && value !== '';

/** 行对象 → 样例行字段（仅标量键，与 candidateRowKeys 口径一致） */
function sampleRowFields(row: unknown): ContractField[] {
  if (!isPlainObject(row)) return [];
  return Object.keys(row)
    .filter((key) => {
      const value = row[key];
      return value === null || typeof value !== 'object';
    })
    .map((name) => {
      const value = row[name];
      const field: ContractField = { name, type: scalarTypeOf(value), origin: 'sample' };
      if (hasExample(value)) field.example = value;
      return field;
    });
}

/** 对象 → 样例对象字段树（递归，depth 防深爆；嵌套数组走「对象数组→array」与「标量数组→array」两类） */
function sampleObjectFields(object: Record<string, any>, depth: number): ContractField[] {
  return Object.keys(object).map((name) => {
    const value = object[name];
    if (Array.isArray(value)) {
      if (value[0] && isPlainObject(value[0])) {
        return {
          name,
          type: 'array',
          items: { name: '', type: 'object', origin: 'sample', properties: sampleRowFields(value[0]) },
          origin: 'sample',
        };
      }
      if (depth > 0 && value.length && (value[0] === null || typeof value[0] !== 'object')) {
        const field: ContractField = { name, type: 'array', origin: 'sample' };
        const first = value.find((item) => item !== null && item !== undefined);
        if (first !== undefined) field.items = { name: '', type: scalarTypeOf(first), origin: 'sample' };
        if (value.length && hasExample(value[0])) field.example = value[0];
        return field;
      }
      return { name, type: 'array', origin: 'sample' };
    }
    if (value && typeof value === 'object') {
      if (depth <= 0) return { name, type: 'object', origin: 'sample' };
      return { name, type: 'object', origin: 'sample', properties: sampleObjectFields(value, depth - 1) };
    }
    const field: ContractField = { name, type: scalarTypeOf(value), origin: 'sample' };
    if (hasExample(value)) field.example = value;
    return field;
  });
}

/** 样例推断产物：响应解包层（result.data 之后）的出参结构 */
export interface SampleResponseShape {
  /** 顶层出参字段树（对象布局含容器 array 字段；数组布局为行字段） */
  fields: ContractField[];
  /** 顶层即数组 */
  isArray: boolean;
  /** 行容器字段名（对象布局下的「数组行列表」；无则 undefined） */
  containerName?: string;
}

/**
 * 样例载荷 → 出参字段树 + 形态标注。行容器选取规则：恰好一个「对象数组」键即它；
 * 多个时优先 list/rows/items/records 类命名的键，否则取第一个（data-mapping 字段候选按此判定）。
 */
export function inferSampleResponse(payload: unknown): SampleResponseShape {
  if (Array.isArray(payload)) {
    return { fields: sampleRowFields(payload[0]), isArray: true };
  }
  if (isPlainObject(payload)) {
    const fields = sampleObjectFields(payload, 3);
    const objectArrayKeys = fields.filter(
      (field) => field.type === 'array' && field.items?.type === 'object' && field.items.properties?.length,
    );
    let containerName: string | undefined;
    if (objectArrayKeys.length === 1) containerName = objectArrayKeys[0].name;
    else if (objectArrayKeys.length > 1) {
      const named = objectArrayKeys.find((field) => /^(list|rows|items|records)$/i.test(field.name));
      containerName = named?.name ?? objectArrayKeys[0].name;
    }
    return { fields, isArray: false, containerName };
  }
  return { fields: [], isArray: false };
}

/** 在已存在的字段树里找「行容器」字段（array 且 items 为对象；优先 pagination.listField 点名） */
export function findRowContainer(fields: ContractField[] | undefined, listField?: string): ContractField | null {
  if (!fields?.length) return null;
  if (listField) {
    const byName = fields.find(
      (field) => field.name === listField && field.type === 'array' && field.items?.type === 'object',
    );
    if (byName) return byName;
  }
  return fields.find((field) => field.type === 'array' && field.items?.type === 'object') ?? null;
}

/** 请求体样例 → 契约请求体根字段（origin='sample'）。对象体/对象数组体可推断；其余（标量/空）交手工。 */
export function inferBodySample(body: unknown): ContractField | undefined {
  if (isPlainObject(body)) {
    return { name: '', type: 'object', origin: 'sample', properties: sampleObjectFields(body, 3) };
  }
  if (Array.isArray(body) && body[0] && isPlainObject(body[0])) {
    return {
      name: '',
      type: 'array',
      origin: 'sample',
      items: { name: '', type: 'object', origin: 'sample', properties: sampleObjectFields(body[0], 3) },
    };
  }
  return undefined;
}
