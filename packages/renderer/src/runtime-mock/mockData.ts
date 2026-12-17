import type { ApiContract, ApiDefinition, ComponentEntryType, ContractField } from '@free-code/types';

/**
 * 渲染端接口 Mock 数据生成（只用于访客「页面定制」里的接口 Mock）。
 *
 * 优先级：接口自带的 mockData → 接口契约的 responseData → 运行时现有空结构 → 组件消费的字段。
 * 生成结果要「像真的」：字段类型/名称能识别的按日期、金额、数量、名称给合理样例值。
 */
export interface RuntimeMockField {
  name: string;
  label?: string;
  type?: 'string' | 'number' | 'integer' | 'boolean' | 'date';
}

export interface RuntimeMockContext {
  apiId?: string;
  elementsMap?: Record<string, ComponentEntryType>;
  liveData?: unknown;
  rowCount?: number;
  /** 本次请求实际带的查询条件（已求值）；mock 的日期范围 / 分页条数 / 同名字段会跟随它 */
  requestArgs?: Record<string, unknown>;
}

export interface RuntimeMockApiOption {
  id: string;
  name: string;
  method: string;
  url: string;
  mocked: boolean;
}

const DEFAULT_ROW_COUNT = 6;

const DATE_RE = /(date|time|timestamp|month|year|week|日期|时间|月份|年月|周)/i;
const ID_RE = /(^id$|id$|code$|number$|编号|序号|编码)/i;
const NAME_RE = /(name|title|label|名称|标题|姓名|项目|品类|类别|类型|状态|status|type|category)/i;
const COUNT_RE = /(count|qty|quantity|num|数量|次数|条数|个数|人数|库存)/i;
const AMOUNT_RE =
  /(amount|price|money|fee|cost|revenue|income|sales|value|rate|ratio|percent|金额|价格|费用|电费|电量|收入|营收|值|率|比例)/i;

function isPlainObject(value: unknown): value is Record<string, any> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function hashText(text: string): number {
  let hash = 0;
  for (let index = 0; index < text.length; index += 1) {
    hash = (hash * 31 + text.charCodeAt(index)) >>> 0;
  }
  return hash;
}

function dateSample(text: string, index: number, rowCount = DEFAULT_ROW_COUNT): string {
  const now = new Date();
  const count = Math.max(1, rowCount);
  const offset = count - 1 - index;
  if (/(year|年份)/i.test(text)) return String(now.getFullYear() - offset);
  if (/(month|月份|年月)/i.test(text) && !/(date|day|日期)/i.test(text)) {
    const monthDate = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    return `${monthDate.getFullYear()}-${pad2(monthDate.getMonth() + 1)}`;
  }
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
  const day = `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  if (/(time|时间|timestamp)/i.test(text) && !/(date|日期)/i.test(text)) {
    return `${day} 08:00:00`;
  }
  return day;
}

function labelSample(text: string, index: number): string {
  if (/(status|state|状态)/i.test(text)) return ['正常', '预警', '停用'][index % 3] ?? '正常';
  if (/(type|category|kind|品类|类别|类型)/i.test(text)) {
    return `类别 ${String.fromCharCode(65 + (index % 6))}`;
  }
  return `示例 ${index + 1}`;
}

function numberSample(text: string, index: number, integer: boolean): number {
  const hash = hashText(text);
  const isAmount = AMOUNT_RE.test(text);
  const base = isAmount ? 100 + (hash % 900) : 10 + (hash % 90);
  const step = isAmount ? 10 + (hash % 25) : 1 + (hash % 9);
  const raw = base + index * step;
  if (integer) return Math.round(raw);
  return Math.round((raw + (hash % 100) / 100) * 100) / 100;
}

function sampleValue(field: RuntimeMockField, index: number, rowCount = DEFAULT_ROW_COUNT): unknown {
  const type = field.type;
  const text = `${field.name.replace(/_/g, ' ')} ${field.label ?? ''}`.toLowerCase().trim();
  if (type === 'boolean') return index % 2 === 0;
  if (type === 'date') return dateSample(text, index, rowCount);
  if (type === 'number' || type === 'integer') {
    if (ID_RE.test(text) && type === 'integer') return index + 1;
    return numberSample(text, index, type === 'integer');
  }
  if (type === 'string') {
    if (DATE_RE.test(text)) return dateSample(text, index, rowCount);
    if (ID_RE.test(text)) return `MOCK-${String(index + 1).padStart(3, '0')}`;
    if (NAME_RE.test(text)) return labelSample(text, index);
    return `示例 ${index + 1}`;
  }
  if (DATE_RE.test(text)) return dateSample(text, index, rowCount);
  if (ID_RE.test(text)) return index + 1;
  if (COUNT_RE.test(text)) return numberSample(text, index, true);
  if (AMOUNT_RE.test(text)) return numberSample(text, index, false);
  if (NAME_RE.test(text)) return labelSample(text, index);
  return `示例 ${index + 1}`;
}

interface ConsumedInfo {
  fields: RuntimeMockField[];
  sourceFields: string[];
  dataFields: string[];
}

function collectConsumed(apiId: string, elementsMap?: Record<string, ComponentEntryType>): ConsumedInfo {
  const fields: RuntimeMockField[] = [];
  const seen = new Set<string>();
  const sourceFields: string[] = [];
  const dataFields: string[] = [];
  const add = (rawName: unknown, label?: unknown, type?: RuntimeMockField['type']): void => {
    if (typeof rawName !== 'string') return;
    const name = rawName.trim();
    if (!name || seen.has(name)) return;
    seen.add(name);
    const field: RuntimeMockField = { name };
    if (typeof label === 'string' && label.trim()) field.label = label.trim();
    if (type) field.type = type;
    fields.push(field);
  };
  const entries = elementsMap ? Object.values(elementsMap) : [];
  entries.forEach((entry: any) => {
    const api = entry?.config?.api;
    if (!api || String(api.apiId ?? '') !== String(apiId)) return;
    if (typeof api.sourceField === 'string' && api.sourceField.trim()) sourceFields.push(api.sourceField.trim());
    const props = (entry?.config?.props || {}) as Record<string, any>;
    if (typeof props.dataField === 'string' && props.dataField.trim()) dataFields.push(props.dataField.trim());
    if (entry.type === 'TablePro') {
      const walkColumns = (columns: unknown): void => {
        if (!Array.isArray(columns)) return;
        columns.forEach((column: any) => {
          if (!column || typeof column !== 'object') return;
          add(column.field, column.title);
          if (Array.isArray(column.children)) walkColumns(column.children);
        });
      };
      walkColumns(props.columns);
      add(props.rowKey);
    } else if (entry.type === 'ChartPro') {
      add(props.xField, 'X 轴');
      const grids = Array.isArray(props.grids) ? props.grids : [];
      grids.forEach((grid: any) => {
        const series = Array.isArray(grid?.series) ? grid.series : [];
        series.forEach((item: any) => {
          if (!item || typeof item !== 'object') return;
          add(item.field, item.name, 'number');
        });
      });
    }
    const commonFieldProps: Array<[string, RuntimeMockField['type']?]> = [
      ['labelField'],
      ['valueField', 'number'],
      ['titleField'],
      ['subtitleField'],
      ['contentField'],
      ['nameField'],
      ['xField'],
      ['yField', 'number'],
    ];
    commonFieldProps.forEach(([key, type]) => add(props[key], undefined, type));
  });
  return { fields, sourceFields, dataFields };
}

function buildListPath(info: ConsumedInfo): string[] {
  const source = info.sourceFields[0] ? info.sourceFields[0].split('.').filter(Boolean) : [];
  const data = info.dataFields[0] ? info.dataFields[0].split('.').filter(Boolean) : [];
  if (!source.length) return data;
  if (!data.length) return source;
  if (source[source.length - 1] === data[0]) return [...source, ...data.slice(1)];
  return [...source, ...data];
}

function makeRowsFromFields(fields: RuntimeMockField[], rowCount: number): Record<string, unknown>[] {
  const effective: RuntimeMockField[] = fields.length
    ? fields
    : [{ name: 'id' }, { name: 'name' }, { name: 'value', type: 'number' }];
  return Array.from({ length: rowCount }, (_, index) => {
    const row: Record<string, unknown> = {};
    effective.forEach((field) => {
      row[field.name] = sampleValue(field, index, rowCount);
    });
    return row;
  });
}

function contractFieldType(field: ContractField): RuntimeMockField['type'] | undefined {
  if (field.type === 'integer') return 'integer';
  if (field.type === 'number') return 'number';
  if (field.type === 'boolean') return 'boolean';
  if (field.type === 'string') return 'string';
  return undefined;
}

function sampleFromContractField(field: ContractField, index: number, rowCount: number): unknown {
  if (Array.isArray(field.enum) && field.enum.length) return field.enum[index % field.enum.length];
  if (field.type === 'object') {
    const result: Record<string, unknown> = {};
    (field.properties ?? []).forEach((child) => {
      if (child?.name) result[child.name] = sampleFromContractField(child, index, rowCount);
    });
    return result;
  }
  if (field.type === 'array') {
    const items = field.items;
    if (items?.type === 'object') {
      const properties = items.properties ?? [];
      if (!properties.length) return [];
      return makeRowsFromContract(properties, rowCount);
    }
    if (items) {
      const itemField: ContractField = { ...items, name: items.name || field.name };
      return Array.from({ length: Math.min(rowCount, 3) }, (_, itemIndex) =>
        sampleFromContractField(itemField, itemIndex, rowCount),
      );
    }
    return [];
  }
  if (field.type === 'string' && /date|time/i.test(field.format ?? '')) {
    return dateSample(`${field.name} ${field.format ?? ''}`, index);
  }
  return sampleValue({ name: field.name, label: field.description, type: contractFieldType(field) }, index, rowCount);
}

function makeRowsFromContract(
  fields: ContractField[],
  rowCount: number,
  consumed: RuntimeMockField[] = [],
): Record<string, unknown>[] {
  const known = new Set(fields.map((field) => field?.name).filter(Boolean));
  const extras = consumed.filter((field) => !known.has(field.name));
  return Array.from({ length: rowCount }, (_, index) => {
    const row: Record<string, unknown> = {};
    fields.forEach((field) => {
      if (field?.name) row[field.name] = sampleFromContractField(field, index, rowCount);
    });
    extras.forEach((field) => {
      row[field.name] = sampleValue(field, index, rowCount);
    });
    return row;
  });
}

function buildFromContract(contract: ApiContract, info: ConsumedInfo, rowCount: number): unknown {
  const fields = contract.responseData ?? [];
  if (contract.responseIsArray) {
    return fields.length
      ? makeRowsFromContract(fields, rowCount, info.fields)
      : makeRowsFromFields(info.fields, rowCount);
  }
  const result: Record<string, unknown> = {};
  let rowsForTotal: number | undefined;
  const listField = contract.pagination?.listField;
  fields.forEach((field) => {
    if (!field?.name) return;
    const isList =
      field.type === 'array' &&
      (field.name === listField || (field.items?.type === 'object' && (field.items.properties?.length ?? 0) > 0));
    if (isList) {
      const properties = field.items?.properties ?? [];
      const rows = properties.length
        ? makeRowsFromContract(properties, rowCount, info.fields)
        : makeRowsFromFields(info.fields, rowCount);
      result[field.name] = rows;
      rowsForTotal = rows.length;
      return;
    }
    result[field.name] = sampleFromContractField(field, 0, rowCount);
  });
  if (rowsForTotal !== undefined) {
    const totalField =
      contract.pagination?.totalField ??
      fields.find(
        (field) =>
          (field.type === 'number' || field.type === 'integer') &&
          /^(total|totalCount|totalCounts|pageTotal|count)$/i.test(field.name),
      )?.name;
    if (totalField) result[totalField] = rowsForTotal;
  }
  return result;
}

function hasArrayInShape(value: unknown, depth = 0): boolean {
  if (Array.isArray(value)) return true;
  if (!isPlainObject(value) || depth > 3) return false;
  return Object.values(value).some(
    (child) => Array.isArray(child) || (isPlainObject(child) && hasArrayInShape(child, depth + 1)),
  );
}

function fillLiveShape(value: unknown, fields: RuntimeMockField[], rowCount: number, depth = 0): unknown {
  if (Array.isArray(value)) {
    const sample = value.find((item) => isPlainObject(item));
    const sampleFields: RuntimeMockField[] = sample ? Object.keys(sample).map((name) => ({ name })) : [];
    return makeRowsFromFields(fields.length ? fields : sampleFields, rowCount);
  }
  if (isPlainObject(value) && depth <= 3) {
    const result: Record<string, unknown> = {};
    let filledRows: number | null = null;
    Object.entries(value).forEach(([key, child]) => {
      if (Array.isArray(child)) {
        const rows = fillLiveShape(child, fields, rowCount, depth + 1);
        result[key] = rows;
        if (Array.isArray(rows)) filledRows = rows.length;
      } else if (isPlainObject(child)) {
        result[key] = fillLiveShape(child, fields, rowCount, depth + 1);
      } else {
        result[key] = child;
      }
    });
    if (filledRows !== null) {
      Object.entries(value).forEach(([key, child]) => {
        if (typeof child === 'number' && /^(total|totalCount|totalCounts|pageTotal|count)$/i.test(key)) {
          result[key] = filledRows;
        }
      });
    }
    return result;
  }
  return value;
}

function nestAtPath(path: string[], value: unknown): unknown {
  let current: unknown = value;
  for (let index = path.length - 1; index >= 0; index -= 1) {
    current = { [path[index]]: current };
  }
  return current;
}

function isEmptyMockData(value: unknown): boolean {
  if (value === null || value === undefined || value === '') return true;
  if (Array.isArray(value)) return value.length === 0;
  if (isPlainObject(value)) return Object.keys(value).length === 0;
  return false;
}

const DATE_VALUE_RE = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/;

function parseDateValue(value: unknown): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value === 'number' && Number.isFinite(value)) {
    const ms = value > 1e12 ? value : value > 1e9 ? value * 1000 : value;
    const date = new Date(ms);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  if (typeof value !== 'string') return null;
  const match = value.trim().match(DATE_VALUE_RE);
  if (!match) return null;
  const date = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    Number(match[4] ?? 0),
    Number(match[5] ?? 0),
    Number(match[6] ?? 0),
  );
  return Number.isNaN(date.getTime()) ? null : date;
}

function addDays(date: Date, delta: number): Date {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + delta,
    date.getHours(),
    date.getMinutes(),
    date.getSeconds(),
  );
}

function readRowCountFromArgs(args: Record<string, unknown>): number | undefined {
  for (const [key, raw] of Object.entries(args)) {
    const lower = key.toLowerCase();
    if (!/^(page_?size|pagesize|size|limit|rows)$/.test(lower)) continue;
    const value = Number(raw);
    if (Number.isFinite(value) && value > 0) return Math.min(50, Math.max(1, Math.trunc(value)));
  }
  return undefined;
}

function findDateRange(args: Record<string, unknown>, rowCount: number): { start: Date; end: Date } | null {
  let start: Date | null = null;
  let end: Date | null = null;
  Object.entries(args).forEach(([key, raw]) => {
    if (raw === null || raw === undefined || raw === '') return;
    const dateishKey = /(date|time|日期|时间)/i.test(key);
    if (Array.isArray(raw) && raw.length >= 2 && dateishKey) {
      const first = parseDateValue(raw[0]);
      const last = parseDateValue(raw[raw.length - 1]);
      if (first && last) {
        start = first;
        end = last;
      }
      return;
    }
    if (isPlainObject(raw) && dateishKey) {
      const first = parseDateValue(raw.start ?? raw.begin ?? raw.from);
      const last = parseDateValue(raw.end ?? raw.to);
      if (first && last) {
        start = first;
        end = last;
      }
      return;
    }
    const parsed = parseDateValue(raw);
    if (!parsed) return;
    const isStart = /(start|begin|from|开始|起始)/i.test(key);
    const isEnd = /(end|finish|结束|截止|终止)|(^|[_\s])to($|[_\s])/i.test(key);
    if (isStart) start = parsed;
    else if (isEnd) end = parsed;
  });
  if (!start && end && rowCount >= 1) start = addDays(end, -(rowCount - 1));
  if (start && !end && rowCount >= 1) end = addDays(start, rowCount - 1);
  if (!start || !end) return null;
  if (start.getTime() > end.getTime()) return { start: end, end: start };
  return { start, end };
}

function formatRangeDate(
  range: { start: Date; end: Date },
  fieldKey: string,
  current: string,
  rowIndex: number,
  rowCount: number,
): string {
  const startMs = range.start.getTime();
  const endMs = Math.max(range.start.getTime(), range.end.getTime());
  const ratio = rowCount > 1 ? Math.min(Math.max(rowIndex, 0), rowCount - 1) / (rowCount - 1) : 0;
  const date = new Date(startMs + (endMs - startMs) * ratio);
  if (/(month|月份|年月)/i.test(fieldKey) && !/(date|day|日期)/i.test(fieldKey)) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;
  }
  const day = `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  const timeMatch = current.match(/\d{2}:\d{2}(?::\d{2})?/);
  const wantsTime = Boolean(timeMatch) || (/(time|时间|timestamp)/i.test(fieldKey) && !/(date|日期)/i.test(fieldKey));
  if (wantsTime) {
    const timePart = timeMatch ? (timeMatch[0].length === 5 ? `${timeMatch[0]}:00` : timeMatch[0]) : '08:00:00';
    return `${day} ${timePart}`;
  }
  return day;
}

interface MockRequestMeta {
  args: Map<string, unknown>;
  dateRange: { start: Date; end: Date } | null;
  rowCount: number;
  dateFields: Set<string>;
}

function collectContractDateFields(fields: ContractField[] | undefined, target: Set<string>): void {
  (fields ?? []).forEach((field) => {
    if (!field) return;
    if (field.type === 'string' && /date|time/i.test(field.format ?? '')) target.add(field.name.toLowerCase());
    if (field.properties?.length) collectContractDateFields(field.properties, target);
    if (field.items?.properties?.length) collectContractDateFields(field.items.properties, target);
  });
}

function applyRequestMeta(value: unknown, meta: MockRequestMeta, rowIndex = 0, depth = 0): unknown {
  if (Array.isArray(value)) {
    return value.map((item, index) => applyRequestMeta(item, meta, isPlainObject(item) ? index : rowIndex, depth + 1));
  }
  if (!isPlainObject(value) || depth > 8) return value;
  const result: Record<string, unknown> = {};
  Object.entries(value).forEach(([key, child]) => {
    if (isPlainObject(child) || Array.isArray(child)) {
      result[key] = applyRequestMeta(child, meta, rowIndex, depth + 1);
      return;
    }
    const argValue = meta.args.get(key.toLowerCase());
    const current = child as unknown;
    if (
      argValue !== undefined &&
      argValue !== null &&
      argValue !== '' &&
      ['string', 'number', 'boolean'].includes(typeof current)
    ) {
      if (typeof current === 'number') {
        const parsed = Number(argValue);
        result[key] = Number.isFinite(parsed) ? parsed : current;
      } else if (typeof current === 'boolean') {
        result[key] = argValue === true || argValue === 'true' || argValue === 1 || argValue === '1';
      } else {
        result[key] = String(argValue);
      }
      return;
    }
    if (
      meta.dateRange &&
      typeof current === 'string' &&
      (DATE_RE.test(key) || meta.dateFields.has(key.toLowerCase()))
    ) {
      result[key] = formatRangeDate(meta.dateRange, key, current, rowIndex, meta.rowCount);
      return;
    }
    result[key] = current;
  });
  return result;
}

export function buildRuntimeMockData(definition: ApiDefinition | undefined, context: RuntimeMockContext = {}): unknown {
  if (!definition) return undefined;
  const requestArgs = isPlainObject(context.requestArgs) ? context.requestArgs : {};
  const argRowCount = readRowCountFromArgs(requestArgs);
  const rowCount = argRowCount ?? (context.rowCount && context.rowCount > 0 ? context.rowCount : DEFAULT_ROW_COUNT);
  const apiId = context.apiId ?? definition.id ?? '';
  const info = collectConsumed(String(apiId), context.elementsMap);
  let data: unknown;
  if (definition.mockData !== undefined && !isEmptyMockData(definition.mockData)) {
    data = definition.mockData;
  } else if (definition.contract?.responseData?.length) {
    data = buildFromContract(definition.contract, info, rowCount);
  } else {
    const live = context.liveData;
    if (Array.isArray(live) || (isPlainObject(live) && hasArrayInShape(live))) {
      data = fillLiveShape(live, info.fields, rowCount);
    } else {
      const rows = makeRowsFromFields(info.fields, rowCount);
      const path = buildListPath(info);
      data = path.length ? nestAtPath(path, rows) : rows;
    }
  }
  const keys = Object.keys(requestArgs);
  if (!keys.length) return data;
  const meta: MockRequestMeta = {
    args: new Map(keys.map((key) => [key.toLowerCase(), requestArgs[key]])),
    dateRange: findDateRange(requestArgs, rowCount),
    rowCount,
    dateFields: new Set(),
  };
  collectContractDateFields(definition.contract?.responseData, meta.dateFields);
  return applyRequestMeta(data, meta, 0, 0);
}
