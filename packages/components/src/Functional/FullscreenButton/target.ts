export type FullscreenTargetMode = 'page' | 'element' | 'document';

export type FullscreenTargetSpec = { type: 'document' } | { type: 'element'; id: string };

export function normalizeFullscreenTargetMode(value: unknown): FullscreenTargetMode {
  return value === 'element' || value === 'document' ? value : 'page';
}

/**
 * 页面根节点 = 页面第一个根级元素；指定元素按元素 id 查 `[data-id]`。
 * 找不到目标时返回 null，由按钮提示，不要静默全屏整个文档。
 */
export function resolveFullscreenTargetSpec(
  mode: unknown,
  targetId: unknown,
  pageRootId: unknown,
): FullscreenTargetSpec | null {
  const normalized = normalizeFullscreenTargetMode(mode);
  if (normalized === 'document') return { type: 'document' };
  const id = normalized === 'element' ? String(targetId ?? '').trim() : String(pageRootId ?? '').trim();
  return id ? { type: 'element', id } : null;
}

export function elementByDataId(id: string): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const elementId = String(id ?? '').trim();
  if (!elementId) return null;
  const escaped = elementId.replace(/["\\]/g, '\\$&');
  const element = document.querySelector(`[data-id="${escaped}"]`);
  return element instanceof HTMLElement ? element : null;
}
