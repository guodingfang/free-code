import type { AiStreamDone } from '../stream/types';
import { extractJsonValue, isPlainRecord, pickText } from '../json';
import type { ApiContract } from '@free-code/types';
import type { AiDraftParseResult } from './types';

export interface MockContextInput {
  name?: string;
  description?: string;
  method?: string;
  url?: string;
  requestArgs?: Array<{ key: string; value: string; mode: string }>;
  contract?: ApiContract | null;
  currentMock?: unknown;
  sample?: unknown;
}

const MAX_MOCK_BYTES = 300 * 1024;
const META_KEYS = ['explanation', 'reason', 'summary'];
const WRAPPER_KEYS = ['mock', 'mockData', 'sample', 'data', 'payload'];

const RULES = [
  '只输出 JSON，不要输出 Markdown 代码围栏或额外说明。',
  '顶层就是「解包后的数据体」：不要写 code / message / success 之类的信封外壳。',
  '字段名与类型必须来自 responseContract 或 sample；契约里标了分页的，按 { list: [...], total: 总数 } 输出。',
  '样例行只用于对齐形状，不要照抄样例里的值；生成贴近业务的中文数据。',
  '用户没指定条数时列表生成 10 条；字段值要彼此自洽（日期、状态、数值范围合理）。',
  '不要输出 token、密钥、Cookie、真实手机号或身份证号。',
];

const OUTPUT_EXAMPLE = {
  list: [
    { deviceName: '东区网关-01', status: '在线', createTime: '2026-10-01 09:12:00' },
    { deviceName: '西区网关-02', status: '离线', createTime: '2026-10-02 14:30:00' },
  ],
  total: 2,
};

function sampleOf(value: unknown, depth = 0): unknown {
  if (depth > 8) return undefined;
  if (Array.isArray(value)) return value.slice(0, 3).map((item) => sampleOf(item, depth + 1));
  if (isPlainRecord(value)) {
    const out: Record<string, unknown> = {};
    Object.entries(value)
      .slice(0, 40)
      .forEach(([key, item]) => {
        if (typeof item === 'string') out[key] = item.slice(0, 120);
        else if (typeof item === 'number' || typeof item === 'boolean' || item === null) out[key] = item;
        else {
          const projected = sampleOf(item, depth + 1);
          if (projected !== undefined) out[key] = projected;
        }
      });
    return out;
  }
  return undefined;
}

/** 组装请求 context：契约、当前 Mock、运行时样例与请求参数 */
export function buildMockContext(input: MockContextInput): Record<string, unknown> {
  const api: Record<string, unknown> = {};
  if (input.name) api.name = input.name;
  if (input.description) api.description = input.description;
  if (input.method) api.method = input.method;
  if (input.url) api.url = input.url;

  const context: Record<string, unknown> = {
    mockSchema: {
      version: 1,
      locale: 'zh-CN',
      rules: RULES,
      outputExample: OUTPUT_EXAMPLE,
    },
    api,
    requestArgs: (input.requestArgs || []).slice(0, 50),
    responseContract: input.contract?.responseData || null,
    pagination: input.contract?.pagination || null,
  };

  const currentMock = sampleOf(input.currentMock);
  if (currentMock !== undefined) context.currentMock = currentMock;
  const sample = sampleOf(input.sample);
  if (sample !== undefined) context.sample = sample;
  return context;
}

function unwrapMock(raw: unknown): unknown {
  if (Array.isArray(raw)) return raw;
  if (!isPlainRecord(raw)) return undefined;
  const keys = Object.keys(raw).filter((key) => !META_KEYS.includes(key));
  if (keys.length === 1 && WRAPPER_KEYS.includes(keys[0])) {
    const wrapped = raw[keys[0]];
    return Array.isArray(wrapped) || isPlainRecord(wrapped) ? wrapped : undefined;
  }
  return keys.length ? raw : undefined;
}

/** 模型输出一律不可信：只接受对象/数组，限制体积，剥掉「mockData」包装层 */
export function normalizeMockDraft(raw: unknown): AiDraftParseResult {
  const value = unwrapMock(raw);
  if (value === undefined) {
    return { value: null, error: 'AI 结果里没有可用的 Mock 数据（需要 JSON 对象或数组）' };
  }
  let size = 0;
  try {
    size = JSON.stringify(value)?.length || 0;
  } catch {
    return { value: null, error: 'AI 结果无法序列化' };
  }
  if (size > MAX_MOCK_BYTES) {
    return { value: null, error: `Mock 数据过大（${Math.round(size / 1024)}KB），请减少条数或字段` };
  }
  return { value };
}

/** 优先结构化 `done.result.schema`，其次正文 JSON */
export function parseMockDraft(done: AiStreamDone): AiDraftParseResult {
  const structured = done.result?.schema;
  if (structured !== undefined && structured !== null) {
    const parsed = normalizeMockDraft(structured);
    if (parsed.value !== null) return parsed;
  }

  const text = pickText(done.result?.content, done.content);
  const extracted = extractJsonValue(text);
  if (extracted !== undefined) return normalizeMockDraft(extracted);

  return { value: null, error: 'AI 没有返回可解析的 JSON 数据' };
}
