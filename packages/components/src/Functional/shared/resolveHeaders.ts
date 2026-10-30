/**
 * 请求头面板里填的是 JSON 文本：直接透传字符串会让 axios 把每个字符当成一个请求头。
 * 解析失败时不写回表单值（面板里的文本保留，避免用户输入被清掉），由调用方提示已忽略。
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
