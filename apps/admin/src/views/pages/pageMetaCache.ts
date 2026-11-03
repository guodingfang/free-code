import type { PageMeta } from '@free-code/types';

const KEY_PREFIX = 'free-code:admin:page-meta:';

/**
 * 列表 → 详情的元信息摆渡：`POST /pages/list` 是唯一带 status / version / author 的页面元信息来源，
 * 没有按 id 查元信息的端点。列表点「配置」时把整行存进 sessionStorage，详情页读取即可；
 * 直接打开详情链接时读不到，由 detail composable 退回列表首屏查找。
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
