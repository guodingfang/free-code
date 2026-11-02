/**
 * 面板里以文本保存的 JSON 对象（如乾坤子应用的 props）。
 * 解析失败时不回写表单值，由调用方渲染提示并跳过本次挂载。
 */
export function parseJsonObject(raw: unknown): { value?: Record<string, any>; invalid: boolean } {
  if (raw === undefined || raw === null || raw === '') return { invalid: false };
  if (typeof raw === 'object' && !Array.isArray(raw)) return { value: raw as Record<string, any>, invalid: false };
  if (typeof raw !== 'string') return { invalid: true };
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return { value: parsed, invalid: false };
  } catch {
    // 落到下面的 invalid
  }
  return { invalid: true };
}
