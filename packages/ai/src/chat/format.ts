/** 模型原始输出的展示形态：JSON / 代码 / 普通文本 */
export interface FormattedRawOutput {
  /** 展示用文本；JSON 已按 2 空格缩进 */
  text: string;
  /** 代码块语言，空串表示按普通文本展示 */
  language: string;
  /** 内容是否为 JSON（决定是否走带行号的代码块） */
  isJson: boolean;
}

const FENCE_PATTERN = /^```([^\n`]*)\n([\s\S]*?)\n?```$/;
const FENCE_PREFIX_PATTERN = /^```[^\n`]*\n?/;

function startsLikeJson(text: string): boolean {
  const head = text.trimStart();
  return head.startsWith('{') || head.startsWith('[');
}

/**
 * 把模型原始输出整理成可展示的代码块。
 * 裸 JSON / ```json 围栏都会重新缩进；截断的 JSON 解析不了，就按原文展示（仍按 JSON 高亮）。
 */
export function formatRawOutput(raw: string): FormattedRawOutput {
  const source = (raw || '').trim();
  if (!source) return { text: '', language: '', isJson: false };

  const fenced = source.match(FENCE_PATTERN);
  const body = (fenced ? fenced[2] : source).trim();
  const fenceLanguage = (fenced?.[1] || '').trim().toLowerCase();

  if (!body) return { text: '', language: '', isJson: false };

  if (startsLikeJson(body) || fenceLanguage === 'json') {
    try {
      return { text: JSON.stringify(JSON.parse(body), null, 2), language: 'json', isJson: true };
    } catch {
      return { text: body, language: 'json', isJson: true };
    }
  }

  return { text: body, language: fenceLanguage, isJson: false };
}

/** 流式内容是否只是模型的结构 JSON（说明为空时不该把整份 JSON 糊在气泡里） */
export function looksLikeJsonOutput(text: string): boolean {
  const source = (text || '').trim();
  if (!source) return false;
  const body = source.startsWith('```') ? source.replace(FENCE_PREFIX_PATTERN, '') : source;
  return startsLikeJson(body);
}
