import type { AiStreamDone } from '@free-code/ai/stream';
import {
  isStyleSetTokenKey,
  readStyleSetMode,
  sanitizeStyleSetTokens,
  STYLE_SET_MODE_KEY,
  STYLE_SET_TOKEN_KEYS,
} from '@free-code/types';
import type { StyleSetMode } from '@free-code/types';
import { TOKEN_CATALOG, TOKEN_GROUP_LABELS } from '@free-code/ui';

/**
 * 样式集 AI 生成的纯逻辑：场景解析、提示词上下文、模型输出解析。
 *
 * 不依赖 Vue 与请求层，方便单独验证。模型输出一律按不可信数据处理：
 * 只接受 `STYLE_SET_TOKEN_KEYS` 词表内的 key，其它 key 只展示、不落库。
 */

/** 面板展示与「应用到表单」用的样式集草稿 */
export interface StyleSetAiDraft {
  name: string;
  description: string;
  /** 模型建议的编码（可选，仍需用户确认；保存前会做 [a-z0-9_-] 收敛） */
  code: string;
  mode: StyleSetMode;
  /** 只包含词表内的覆盖值（未列出的继续跟随模式默认值） */
  tokens: Record<string, string>;
  explanation: string;
  /** 模型给出但不在词表里的 key，仅用于提示，不落库 */
  ignoredKeys: string[];
  /** structured = done.result.schema；text = 正文里的 JSON */
  source: 'structured' | 'text';
}

export interface StyleSetAiParseResult {
  draft: StyleSetAiDraft | null;
  error: string;
}

/** 发给模型的单个 token 说明（提示词上下文） */
export interface StyleSetAiTokenSpec {
  key: string;
  label: string;
  group: string;
  type: string;
  options?: readonly string[];
  defaultLight: string;
  defaultDark: string;
}

const STYLE_SCENE_EXACT = [
  'style_generate',
  'style_set_generate',
  'style-set-generate',
  'styleset_generate',
  'theme_generate',
];

/**
 * 从 `/ai/config` 的场景里找「样式集生成」场景。
 *
 * 只认服务端已经登记的场景（文档要求不要在前端传未知 scene），
 * 因此这里用的是「在服务端返回的列表里挑」，而不是硬编码一个 code 直接发请求。
 */
export function findStyleSetScene<T extends { code: string }>(scenes: readonly T[] | null | undefined): T | null {
  if (!scenes?.length) return null;
  const exact = scenes.find((scene) => STYLE_SCENE_EXACT.includes(scene.code.toLowerCase()));
  if (exact) return exact;
  return (
    scenes.find((scene) => /style.*(set|theme|token)/i.test(scene.code)) ||
    scenes.find((scene) => /(set|theme|token).*generate/i.test(scene.code)) ||
    null
  );
}

/** 词表快照：key / 中文名 / 分组 / 值类型 / 明暗默认值，作为提示词里唯一的 key 来源 */
export function buildTokenSpecs(): StyleSetAiTokenSpec[] {
  return STYLE_SET_TOKEN_KEYS.map((key) => {
    const def = TOKEN_CATALOG[key];
    const spec: StyleSetAiTokenSpec = {
      key,
      label: def.label,
      group: TOKEN_GROUP_LABELS[def.group],
      type: def.type,
      defaultLight: def.defaultLight,
      defaultDark: def.defaultDark,
    };
    if (def.options) spec.options = def.options;
    return spec;
  });
}

const OUTPUT_RULES = [
  '只输出 JSON，不要输出 Markdown 代码围栏或额外说明。',
  'tokens 的 key 必须取自 tokens 列表里的 key（CSS 变量名，含 -- 前缀），不要自造 key。',
  'tokens 只需要列出相对默认值有改动的项；未列出的继续跟随默认值。',
  '颜色用 #rrggbb；阴影、字体系列等用完整 CSS 值；数值类字段保持列表里的单位写法。',
  'mode 取 light / dark / both。',
];

/** 组装请求里的 context（样式集场景的前端约定，见 docs/style-sets-and-design-tokens.md §14） */
export function buildStyleSetAiContext(draft: StyleSetAiDraft | null): Record<string, unknown> {
  const context: Record<string, unknown> = {
    styleSetSchema: {
      version: 1,
      locale: 'zh-CN',
      mode: draft?.mode ?? 'both',
      tokens: buildTokenSpecs(),
      rules: OUTPUT_RULES,
      outputExample: {
        name: '青山绿主题',
        description: '绿色能源场景，主色深绿，圆角小',
        mode: 'light',
        tokens: {
          '--primary-color': '#2f8f5b',
          '--primary-color-hover': '#267a4c',
          '--border-radius': '4px',
        },
      },
    },
  };
  if (draft) {
    context.currentStyleSet = {
      name: draft.name,
      description: draft.description,
      mode: draft.mode,
      tokens: draft.tokens,
    };
  }
  return context;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function pickText(...candidates: unknown[]): string {
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
  }
  return '';
}

/** 模型常在 JSON 外加说明文字或代码围栏：两种都剥掉再解析 */
export function extractJsonObject(text: string): Record<string, unknown> | null {
  const trimmed = String(text || '').trim();
  if (!trimmed) return null;

  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;

  const direct = asRecord(safeParse(candidate));
  if (direct) return direct;

  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start >= 0 && end > start) return asRecord(safeParse(candidate.slice(start, end + 1)));
  return null;
}

function safeParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** 兼容 `{ tokens }`、`{ styleSet: { tokens } }`、顶层直接是 token 键三种形状 */
function toDraft(value: Record<string, unknown>, source: StyleSetAiDraft['source']): StyleSetAiDraft | null {
  const nested = asRecord(value.styleSet) || asRecord(value.style_set) || asRecord(value.result);
  const tokenSource = asRecord(value.tokens) || asRecord(nested?.tokens) || value;

  const rawTokens: Record<string, unknown> = {};
  Object.entries(tokenSource).forEach(([key, tokenValue]) => {
    if (!key.startsWith('--')) return;
    if (tokenValue === null || tokenValue === undefined || tokenValue === '') return;
    rawTokens[key] = tokenValue;
  });

  const tokens = sanitizeStyleSetTokens(rawTokens);
  if (!Object.keys(tokens).length) return null;

  const ignoredKeys = Object.keys(rawTokens).filter((key) => !isStyleSetTokenKey(key));

  const rawMode = pickText(nested?.mode, value.mode, nested?.[STYLE_SET_MODE_KEY], value[STYLE_SET_MODE_KEY]);
  const mode: StyleSetMode =
    rawMode === 'light' || rawMode === 'dark' || rawMode === 'both' ? rawMode : readStyleSetMode(tokens);

  return {
    name: pickText(nested?.name, value.name),
    description: pickText(nested?.description, value.description),
    code: toCodeSuggestion(pickText(nested?.code, value.code)),
    mode,
    tokens,
    explanation: pickText(value.explanation, value.reason, value.summary, value.designNotes),
    ignoredKeys,
    source,
  };
}

/** 编码只允许小写字母 / 数字 / 下划线 / 连字符（后端唯一编码，最终仍由用户确认） */
export function toCodeSuggestion(code: string): string {
  return String(code || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^[_-]+|[_-]+$/g, '')
    .slice(0, 50);
}

/**
 * 解析 `done`：优先结构化 `result.schema`，其次正文 JSON。
 * 结构化结果里也可能没有 tokens（例如场景还没真正落地），此时继续尝试正文。
 */
export function parseStyleSetAiResult(done: AiStreamDone): StyleSetAiParseResult {
  const structured = asRecord(done.result?.schema);
  if (structured) {
    const draft = toDraft(structured, 'structured');
    if (draft) {
      if (!draft.explanation) draft.explanation = pickText(done.result?.explanation);
      return { draft, error: '' };
    }
  }

  const textValue = extractJsonObject(pickText(done.result?.content, done.content));
  if (textValue) {
    const draft = toDraft(textValue, 'text');
    if (draft) {
      if (!draft.explanation) draft.explanation = pickText(textValue.explanation, done.result?.explanation);
      return { draft, error: '' };
    }
  }

  return {
    draft: null,
    error: structured || textValue ? 'AI 结果里没有 `tokens`，无法识别为样式集' : 'AI 没有返回可解析的 JSON 样式集',
  };
}
