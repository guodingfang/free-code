import type { PageMeta } from '@free-code/types';

const KEY_PREFIX = 'free-code:admin:page-meta:';

/**
 * 列表 → 详情的元信息摆渡：列表缓存整行进 sessionStorage；直连详情时退回列表首屏查找。
 */
export function rememberPageMeta(meta: PageMeta): void {
  try {
    sessionStorage.setItem(KEY_PREFIX + meta.id, JSON.stringify(meta));
  } catch {
    // 隐私模式 / 配额满：详情页会退回列表首屏查找
  }
}

export function recallPageMeta(pageId: string): PageMeta | null {
  try {
    const raw = sessionStorage.getItem(KEY_PREFIX + pageId);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PageMeta;
    return parsed && String(parsed.id) === String(pageId) ? parsed : null;
  } catch {
    return null;
  }
}
