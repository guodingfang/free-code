/**
 * 请求头是 JSON 文本，直接透传会把每个字符当成请求头；解析失败不写回并提示。
 */
export function resolveHeaders(raw: any): { headers?: Record<string, any>; invalid: boolean } {
  if (raw === undefined || raw === null || raw === '') return { invalid: false };
  if (typeof raw !== 'string') return { headers: raw as Record<string, any>, invalid: false };
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return { headers: parsed, invalid: false };
  } catch {
    // 落到下面的 invalid
  }
  return { invalid: true };
}
