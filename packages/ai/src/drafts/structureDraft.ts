import type { AiStreamDone } from '../stream/types';
import { extractJsonValue, isPlainRecord, pickText } from '../json';
import type { ApiContract } from '@free-code/types';
import type { AiDraftParseResult } from './types';

export type StructureTarget = 'table' | 'chart';

export interface TableColumnDraft {
  field: string;
  title: string;
  width?: number;
  minWidth?: number;
  align: 'left' | 'center' | 'right';
  sortable: boolean;
  visible: boolean;
  fixed: '' | 'left' | 'right';
  type: '' | 'seq' | 'html';
}

export interface ChartSeriesDraft {
  name: string;
  field: string;
  type: 'bar' | 'line';
  data: number[];
  yAxis: 'left' | 'right';
  stack: string;
  color?: string;
}

export interface ChartGridDraft {
  title: string;
  unit: [string, string];
  series: ChartSeriesDraft[];
}

export interface StructureDraft {
  dataField?: string;
  xField?: string;
  columns?: TableColumnDraft[];
  grids?: ChartGridDraft[];
  explanation?: string;
}

export interface StructureContextInput {
  target: StructureTarget;
  props: Record<string, any>;
  rowKeys?: string[];
  candidateKeys?: string[];
  rows?: Record<string, any>[];
  contract?: ApiContract | null;
}

const ALIGNS = ['left', 'center', 'right'] as const;
const FIXED = ['', 'left', 'right'] as const;
const COLUMN_TYPES = ['', 'seq', 'html'] as const;

const MAX_COLUMNS = 80;
const MAX_GRIDS = 20;
const MAX_SERIES = 20;

const TABLE_RULES = [
  '只输出 JSON，不要输出 Markdown 代码围栏或额外说明。',
  '顶层字段只允许：dataField / columns / explanation。',
  'columns 是完整的列配置，会替换现有列；字段名必须来自样例行或响应契约，不要编造。',
  '每列允许：field / title / width / minWidth / align / sortable / visible / fixed / type。',
  'title 用简洁中文；不需要展示的字段不要输出；序号列用 { "type": "seq", "title": "序号", "field": "" }。',
  'align 取 left / center / right；fixed 取 "" / left / right；type 取 "" / seq / html。',
  'dataField 只在样例响应是包裹对象时给出（如 { list: [...] } → "list"）。',
];

const CHART_RULES = [
  '只输出 JSON，不要输出 Markdown 代码围栏或额外说明。',
  '顶层字段只允许：dataField / xField / grids / explanation。',
  'grids 是完整的图表配置，会替换现有图表；字段名必须来自样例行或响应契约，不要编造。',
  '每个图表允许：title / unit / series；unit 是 [左轴单位, 右轴单位]。',
  '系列允许：name / field / type / yAxis / stack；type 取 bar / line，yAxis 取 left / right。',
  '同一量纲的字段放左轴，比率/百分比放右轴；不要为每个字段单独建一个图表。',
  'dataField 是数据数组字段（如 list），xField 是 X 轴字段（如 month / date / name）。',
];

const TABLE_EXAMPLE = {
  dataField: 'list',
  columns: [
    { field: 'deviceName', title: '设备名称', align: 'left', sortable: false, visible: true, fixed: '', type: '' },
    { field: 'status', title: '状态', align: 'left', sortable: true, visible: true, fixed: '', type: '' },
    {
      field: 'createTime',
      title: '创建时间',
      width: 180,
      align: 'left',
      sortable: true,
      visible: true,
      fixed: '',
      type: '',
    },
  ],
  explanation: '设备列表：名称、状态、创建时间',
};

const CHART_EXAMPLE = {
  dataField: 'list',
  xField: 'month',
  grids: [
    {
      title: '销售额与增长率',
      unit: ['万元', '%'],
      series: [
        { name: '销售额', field: 'sales', type: 'bar', yAxis: 'left', stack: '' },
        { name: '增长率', field: 'growth', type: 'line', yAxis: 'right', stack: '' },
      ],
    },
  ],
  explanation: '销售额用柱状图，增长率用右轴折线',
};

function textOf(value: unknown, max: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : undefined;
}

function numberIn(value: unknown, min: number, max: number): number | undefined {
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric >= min && numeric <= max ? Math.round(numeric) : undefined;
}

function sampleRows(rows: Record<string, any>[] | undefined): Array<Record<string, unknown>> {
  return (rows || []).slice(0, 3).map((row) => {
    const out: Record<string, unknown> = {};
    Object.entries(row || {})
      .slice(0, 40)
      .forEach(([key, value]) => {
        if (typeof value === 'string') out[key] = value.slice(0, 120);
        else if (typeof value === 'number' || typeof value === 'boolean' || value === null) out[key] = value;
        else if (Array.isArray(value)) out[key] = `[array:${value.length}]`;
        else if (isPlainRecord(value)) out[key] = '{object}';
      });
    return out;
  });
}

/** 组装请求 context：样例行、已知字段与当前配置（用于「在原结构上调整」） */
export function buildStructureContext(input: StructureContextInput): Record<string, unknown> {
  const current: Record<string, unknown> = {};
  const dataField = textOf(input.props?.dataField, 100);
  if (dataField) current.dataField = dataField;
  if (input.target === 'chart') {
    const xField = textOf(input.props?.xField, 100);
    if (xField) current.xField = xField;
    if (Array.isArray(input.props?.grids)) current.grids = input.props.grids;
  } else if (Array.isArray(input.props?.columns)) {
    current.columns = input.props.columns;
  }

  const knownKeys = Array.from(new Set([...(input.rowKeys || []), ...(input.candidateKeys || [])])).slice(0, 200);

  return {
    structureSchema: {
      version: 1,
      locale: 'zh-CN',
      target: input.target,
      rules: input.target === 'table' ? TABLE_RULES : CHART_RULES,
      outputExample: input.target === 'table' ? TABLE_EXAMPLE : CHART_EXAMPLE,
    },
    current,
    sample: {
      knownKeys,
      rows: sampleRows(input.rows),
    },
    responseContract: input.contract?.responseData || null,
  };
}

function normalizeColumn(raw: unknown): TableColumnDraft | null {
  if (!isPlainRecord(raw)) return null;
  const field = textOf(raw.field, 100) || '';
  const typeRaw = String(raw.type || '')
    .trim()
    .toLowerCase();
  const type = (COLUMN_TYPES as readonly string[]).includes(typeRaw) ? (typeRaw as TableColumnDraft['type']) : '';
  if (!field && type !== 'seq') return null;

  const alignRaw = String(raw.align || 'left')
    .trim()
    .toLowerCase();
  const fixedRaw = String(raw.fixed || '')
    .trim()
    .toLowerCase();
  const column: TableColumnDraft = {
    field,
    title: textOf(raw.title, 100) || (type === 'seq' ? '序号' : field),
    align: (ALIGNS as readonly string[]).includes(alignRaw) ? (alignRaw as TableColumnDraft['align']) : 'left',
    sortable: raw.sortable === true,
    visible: raw.visible !== false,
    fixed: (FIXED as readonly string[]).includes(fixedRaw) ? (fixedRaw as TableColumnDraft['fixed']) : '',
    type,
  };
  const width = numberIn(raw.width, 20, 2000);
  if (width) column.width = width;
  const minWidth = numberIn(raw.minWidth, 20, 2000);
  if (minWidth) column.minWidth = minWidth;
  return column;
}

function normalizeSeries(raw: unknown): ChartSeriesDraft | null {
  if (!isPlainRecord(raw)) return null;
  const field = textOf(raw.field, 100) || '';
  const data = Array.isArray(raw.data)
    ? raw.data
        .map((item) => Number(item))
        .filter((item) => Number.isFinite(item))
        .slice(0, 200)
    : [];
  if (!field && !data.length) return null;

  const typeRaw = String(raw.type || 'bar')
    .trim()
    .toLowerCase();
  const yAxisRaw = String(raw.yAxis || 'left')
    .trim()
    .toLowerCase();
  const series: ChartSeriesDraft = {
    name: textOf(raw.name, 100) || field || '系列',
    field,
    type: typeRaw === 'line' ? 'line' : 'bar',
    data,
    yAxis: yAxisRaw === 'right' ? 'right' : 'left',
    stack: textOf(raw.stack, 50) || '',
  };
  const color = textOf(raw.color, 20);
  if (color && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(color)) series.color = color;
  return series;
}

function normalizeGrid(raw: unknown): ChartGridDraft | null {
  if (!isPlainRecord(raw)) return null;
  const series = Array.isArray(raw.series)
    ? raw.series
        .slice(0, MAX_SERIES)
        .map(normalizeSeries)
        .filter((item): item is ChartSeriesDraft => item !== null)
    : [];
  if (!series.length) return null;

  const units = Array.isArray(raw.unit) ? raw.unit : [];
  return {
    title: textOf(raw.title, 100) || '图表',
    unit: [textOf(units[0], 20) || '', textOf(units[1], 20) || ''],
    series,
  };
}

function unknownKeyWarnings(fields: string[], knownKeys: string[] | undefined, label: string): string[] {
  if (!knownKeys?.length) return [];
  const known = new Set(knownKeys);
  const unknown = fields.filter((field) => field && !known.has(field));
  return unknown.length ? [`${label}字段不在样例/契约里：${unknown.slice(0, 8).join('、')}`] : [];
}

/** 模型输出一律不可信：按目标白名单收窄，字段名与样例/契约比对后给出警告 */
export function normalizeStructureDraft(
  raw: unknown,
  target: StructureTarget,
  knownKeys?: string[],
): AiDraftParseResult {
  if (!isPlainRecord(raw) && !Array.isArray(raw)) {
    return { value: null, error: 'AI 结果不是 JSON 对象或数组' };
  }
  const record: Record<string, unknown> = isPlainRecord(raw)
    ? raw
    : { [target === 'table' ? 'columns' : 'grids']: raw };

  const draft: StructureDraft = {};
  const warnings: string[] = [];

  const dataField = textOf(record.dataField, 100);
  if (dataField) draft.dataField = dataField;

  if (target === 'chart') {
    const xField = textOf(record.xField, 100);
    if (xField) draft.xField = xField;

    const gridSource = Array.isArray(record.grids) ? record.grids : [];
    const grids = gridSource
      .slice(0, MAX_GRIDS)
      .map(normalizeGrid)
      .filter((item): item is ChartGridDraft => item !== null);
    if (grids.length) {
      draft.grids = grids;
      warnings.push(
        ...unknownKeyWarnings(
          grids.flatMap((grid) => grid.series.map((series) => series.field)),
          knownKeys,
          '系列',
        ),
      );
    }
    if (record.columns !== undefined) warnings.push('目标为图表，已忽略 columns');
  } else {
    const columnSource = Array.isArray(record.columns) ? record.columns : [];
    const columns = columnSource
      .slice(0, MAX_COLUMNS)
      .map(normalizeColumn)
      .filter((item): item is TableColumnDraft => item !== null);
    if (columns.length) {
      draft.columns = columns;
      warnings.push(
        ...unknownKeyWarnings(
          columns.map((column) => column.field),
          knownKeys,
          '列',
        ),
      );
    }
    if (record.grids !== undefined) warnings.push('目标为表格，已忽略 grids');
  }

  const explanation = pickText(record.explanation, record.reason, record.summary);
  if (explanation) draft.explanation = explanation;

  const recognized = target === 'table' ? Boolean(draft.columns?.length) : Boolean(draft.grids?.length);
  if (!recognized) {
    return {
      value: null,
      error: target === 'table' ? 'AI 结果里没有可用的列配置' : 'AI 结果里没有可用的图表配置',
    };
  }
  return { value: draft, warnings };
}

/** 优先结构化 `done.result.schema`，其次正文 JSON；允许顶层直接返回数组 */
export function parseStructureDraft(
  done: AiStreamDone,
  target: StructureTarget,
  knownKeys?: string[],
): AiDraftParseResult {
  const structured = done.result?.schema;
  if (structured !== undefined && structured !== null) {
    const parsed = normalizeStructureDraft(structured, target, knownKeys);
    if (parsed.value) {
      const draft = parsed.value as StructureDraft;
      if (!draft.explanation) draft.explanation = pickText(done.result?.explanation);
      return parsed;
    }
  }

  const text = pickText(done.result?.content, done.content);
  const extracted = extractJsonValue(text);
  if (extracted !== undefined) {
    const parsed = normalizeStructureDraft(extracted, target, knownKeys);
    if (parsed.value) {
      const draft = parsed.value as StructureDraft;
      if (!draft.explanation) draft.explanation = pickText(done.result?.explanation);
      return parsed;
    }
    return parsed;
  }

  return {
    value: null,
    error: structured ? 'AI 结果里没有可用的结构配置' : 'AI 没有返回可解析的 JSON 结构',
  };
}
