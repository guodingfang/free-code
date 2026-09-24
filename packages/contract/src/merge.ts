import type { ApiContract, ApiDefinition, ContractField, ContractParam } from '@free-code/types';
import type { ConsumedPoint } from './types';
import {
  inferBodySample,
  inferSampleResponse,
  findRowContainer,
  scalarTypeOf,
  type SampleResponseShape,
} from './sample';

/**
 * 三通道合并：样例推断(sample) / 消费反推(consumed) / 人工(manual)。
 * 权重：manual > consumed > sample。契约「重推」只做增量合并，绝不删除：
 * - 人工字段整体保留（含子树），示例变化不覆盖；
 * - 样例字段刷新类型/示例；消失于样例但页面仍在消费的字段保留；
 * - 曾为 consumed 但页面已不再引用的字段降级标 stale（灰显提示，UI 可手动删）；
 * - stale 字段若重新被消费则恢复 consumed。
 */

export interface MergeContext {
  /** 当前页面仍在消费的字段名 */
  consumed: Set<string>;
  /** 字段名 → 可读语义（列标题/系列名），用于描述与消费标注 */
  labels: Map<string, string>;
}

export function ctxOf(consumed: ConsumedPoint[] | undefined): MergeContext {
  const points = (consumed ?? []).filter((point) => !!point.field);
  return {
    consumed: new Set(points.map((point) => point.field)),
    labels: new Map(points.filter((point) => point.desc).map((point) => [point.field, point.desc as string])),
  };
}

/** 新字段带入 origin 标注（consumed 命中才改；避免改到样例字段对象本身） */
function withOrigin(freshField: ContractField, ctx: MergeContext): ContractField {
  if (!ctx.consumed.has(freshField.name)) return freshField;
  const desc = ctx.labels.get(freshField.name);
  return desc ? { ...freshField, origin: 'consumed', description: desc } : { ...freshField, origin: 'consumed' };
}

function mergeFieldList(
  existing: ContractField[] | undefined,
  fresh: ContractField[] | undefined,
  ctx: MergeContext,
): ContractField[] {
  const byName = new Map<string, ContractField>((existing ?? []).map((field) => [field.name, field]));
  const out: ContractField[] = [];
  const seen = new Set<string>();

  (fresh ?? []).forEach((freshField) => {
    seen.add(freshField.name);
    const existingField = byName.get(freshField.name);
    if (!existingField) {
      out.push(withOrigin(freshField, ctx));
      return;
    }
    if (existingField.origin === 'manual') {
      // 人工字段整体保留（含子树与示例），样例变化不覆盖
      out.push(existingField);
      return;
    }
    // 非人工：origin 跟随「当前是否仍被消费」刷新；描述优先组件语义
    const origin: ContractField['origin'] = ctx.consumed.has(freshField.name) ? 'consumed' : 'sample';
    const desc = ctx.labels.get(freshField.name);
    const base: ContractField = {
      ...existingField,
      origin,
      description: desc ?? existingField.description ?? freshField.description,
    };
    if (freshField.type === 'object' && existingField.type === 'object') {
      out.push({
        ...base,
        properties: mergeFieldList(existingField.properties, freshField.properties, ctx),
      });
      return;
    }
    if (
      freshField.type === 'array' &&
      existingField.type === 'array' &&
      freshField.items?.type === 'object' &&
      existingField.items
    ) {
      out.push({
        ...base,
        items: {
          ...existingField.items,
          name: existingField.items.name ?? freshField.items.name,
          type: 'object',
          properties: mergeFieldList(existingField.items.properties, freshField.items.properties, ctx),
        },
      });
      return;
    }
    // 标量 / 形态变化：刷新类型与示例，保留人工录入过的元信息
    out.push({
      ...base,
      type: freshField.type,
      items: freshField.items,
      properties: freshField.properties,
      required: existingField.required ?? freshField.required,
      format: existingField.format ?? freshField.format,
      enum: existingField.enum ?? freshField.enum,
      example: freshField.example ?? existingField.example,
    });
  });

  // 不在新样例里的既有字段：人工保留；consumed 且仍在消费保留，否则 stale；其余保留原状
  (existing ?? []).forEach((existingField) => {
    if (seen.has(existingField.name)) return;
    if (existingField.origin === 'manual') out.push(existingField);
    else if (existingField.origin === 'consumed') {
      out.push(ctx.consumed.has(existingField.name) ? existingField : { ...existingField, origin: 'stale' });
    } else out.push(existingField);
  });
  return out;
}

/** 兜底把「当前仍在消费、但样例与既有契约都没有」的字段补进行作用域（type 默认 string，供人工补类型） */
function ensureConsumedFields(fields: ContractField[], ctx: MergeContext, isArray: boolean): ContractField[] {
  if (!ctx.consumed.size) return fields;
  const base = fields.slice();
  const container = findRowContainer(base);
  const scope = isArray ? base : container ? (container.items?.properties ?? []) : base;
  const names = new Set(scope.map((field) => field.name));
  const missing = [...ctx.consumed].filter((fieldName) => !names.has(fieldName));
  if (!missing.length) return base;
  const add: ContractField[] = missing.map((fieldName) => ({
    name: fieldName,
    type: 'string',
    origin: 'consumed',
    description: ctx.labels.get(fieldName),
  }));
  if (container) {
    return base.map((field) =>
      field === container
        ? {
            ...field,
            items: { ...(field.items as ContractField), properties: [...(container.items?.properties ?? []), ...add] },
          }
        : field,
    );
  }
  return [...base, ...add];
}

/** 请求参数：definition.params 键 → ContractParam（query；类型/示例取自当前值，人工 description 不覆盖） */
export function inferRequestParams(definition?: ApiDefinition): ContractParam[] {
  const params = definition?.params;
  if (!params || typeof params !== 'object' || Array.isArray(params)) return [];
  const out: ContractParam[] = [];
  Object.keys(params).forEach((name) => {
    const value = params[name];
    const scalar = value === null || typeof value !== 'object';
    const param: ContractParam = { name, in: 'query', type: scalar ? scalarTypeOf(value) : 'string', required: false };
    if (scalar && value !== '' && value !== null && value !== undefined) param.example = value;
    out.push(param);
  });
  return out;
}

function mergeParams(existing: ContractParam[] | undefined, fresh: ContractParam[]): ContractParam[] {
  const byName = new Map<string, ContractParam>((existing ?? []).map((param) => [param.name, param]));
  const out: ContractParam[] = [];
  const seen = new Set<string>();
  fresh.forEach((param) => {
    seen.add(param.name);
    const existingParam = byName.get(param.name);
    if (!existingParam) {
      out.push(param);
      return;
    }
    // 更新类型/示例（描述等人工信息保留）
    out.push({
      ...existingParam,
      type: param.type,
      example: param.example ?? existingParam.example,
      required: existingParam.required ?? param.required,
    });
  });
  existing?.forEach((existingParam) => {
    if (!seen.has(existingParam.name)) out.push(existingParam);
  });
  return out;
}

/**
 * 请求体根字段合并：以 prev（人工优先）为准、sample 刷新结构。
 * 请求体不被页面「消费」（consume 只扫展示侧），故空 ctx、无 consumed/stale。
 * 规则：prev 存在时绝不删（即便 sample 缺）；两者根同为 object → 子字段 mergeFieldList；
 * 根形态不一致（prev=object / sample=array…）→ 保留 prev 不被样例推翻。
 */
function mergeRequestBody(
  prev: ContractField | undefined,
  sample: ContractField | undefined,
): ContractField | undefined {
  if (prev) {
    if (!sample) return prev;
    if (prev.type === 'object' && sample.type === 'object') {
      return {
        ...prev,
        properties: mergeFieldList(prev.properties, sample.properties, ctxOf(undefined)),
      };
    }
    return prev;
  }
  return sample ?? undefined;
}

export interface MergeContractInput {
  /** 既有契约（可能 undefined） */
  prev?: ApiContract;
  /** 接口定义（definition.params 推断请求参数；信封解包用 payloadOfApi 完成后再传 payload） */
  definition?: ApiDefinition;
  /** 样例载荷（result.data 解包后），由 payloadOfApi(definition, liveData) 提供 */
  payload?: unknown;
  /** 当前页面消费该接口的字段点 */
  consumed?: ConsumedPoint[];
}

export interface MergeContractResult {
  /** 合并后的契约；无任何内容时返回 undefined */
  contract: ApiContract | undefined;
  /** 相对 prev 是否有实质变化（updatedAt 不计） */
  changed: boolean;
}

/** 无实质内容比较（忽略 updatedAt） */
function normOf(contract: ApiContract | undefined): string {
  if (!contract) return '{}';
  const { updatedAt: _updatedAt, ...rest } = contract;
  return JSON.stringify(rest);
}

/**
 * 契约三通道合并（供契约编辑器的「从样例推断」「从组件消费反推」按钮调用）。
 * 约定：出参作用在 result.data 解包后的那一层；行字段位于「行容器（对象数组）」内。
 */
export function mergeContract(input: MergeContractInput): MergeContractResult {
  const { prev, definition, payload, consumed } = input;
  const ctx = ctxOf(consumed);
  const fresh: SampleResponseShape = inferSampleResponse(payload);
  const prevHas = !!prev?.responseData?.length;
  // 形态沿用既有契约（避免用户已有结构被样例跳变推翻）；无既有契约时才跟随样例
  const effectiveIsArray = prevHas ? !!prev?.responseIsArray : fresh.isArray;

  let merged = mergeFieldList(prev?.responseData, fresh.fields, ctx);
  if (ctx.consumed.size) merged = ensureConsumedFields(merged, ctx, effectiveIsArray);

  const body = mergeRequestBody(prev?.requestBody, inferBodySample(definition?.body));

  const empty = merged.length === 0 && !ctx.consumed.size && !body && !inferRequestParams(definition).length;
  if (!prev && empty) return { contract: undefined, changed: false };

  const container = findRowContainer(merged, prev?.pagination?.listField);
  const totalName = container
    ? merged.find(
        (field) =>
          field !== container &&
          field.type !== 'array' &&
          /^(total|totalCount|totalCounts|pageTotal|count)$/i.test(field.name),
      )?.name
    : undefined;
  const pagination =
    container || (prev?.pagination?.listField && !effectiveIsArray)
      ? {
          listField: container?.name ?? prev?.pagination?.listField,
          totalField: totalName ?? prev?.pagination?.totalField,
        }
      : undefined;

  const params = mergeParams(prev?.requestParams, inferRequestParams(definition));
  const next: ApiContract = {
    ...(params.length ? { requestParams: params } : {}),
    ...(body ? { requestBody: body } : {}),
    responseData: merged,
    responseIsArray: effectiveIsArray,
    ...(pagination && pagination.listField
      ? { pagination: pagination as { listField: string; totalField?: string } }
      : {}),
    updatedAt: new Date().toISOString(),
  };

  if (!prev) return { contract: next, changed: true };
  if (normOf(prev) === normOf(next)) return { contract: prev, changed: false };
  return { contract: next, changed: true };
}
