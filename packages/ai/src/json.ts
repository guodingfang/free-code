/**
 * 模型输出的 JSON 收敛工具（与 UI 无关）。
 *
 * 模型常把 JSON 包在代码围栏或说明文字里，也可能直接返回数组；调用方拿到的是
 * `unknown`，必须再用各自的业务校验器收窄。
 */

export function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/** 取第一个非空字符串（兼容 explanation / reason / summary 等不同字段名） */
export function pickText(...candidates: unknown[]): string {
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
  }
  return '';
}

export function parseJsonText(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** 剥掉代码围栏与前后说明，取第一段可解析的 JSON（对象或数组） */
export function extractJsonValue(text: string): unknown {
  const trimmed = String(text || '').trim();
  if (!trimmed) return undefined;

  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenced ? fenced[1] : trimmed).trim();
  const direct = parseJsonText(candidate);
  if (direct !== undefined) return direct;

  const objectStart = candidate.indexOf('{');
  const objectEnd = candidate.lastIndexOf('}');
  if (objectStart >= 0 && objectEnd > objectStart) {
    const value = parseJsonText(candidate.slice(objectStart, objectEnd + 1));
    if (value !== undefined) return value;
  }

  const arrayStart = candidate.indexOf('[');
  const arrayEnd = candidate.lastIndexOf(']');
  if (arrayStart >= 0 && arrayEnd > arrayStart) {
    const value = parseJsonText(candidate.slice(arrayStart, arrayEnd + 1));
    if (value !== undefined) return value;
  }
  return undefined;
}

export function extractJsonRecord(text: string): Record<string, unknown> | null {
  const value = extractJsonValue(text);
  return isPlainRecord(value) ? value : null;
}
