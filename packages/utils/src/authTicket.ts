/**
 * F-1 票据登录态（契约见 docs/F1票据登录态实施方案.md）：URL fragment 的票据读写与占位开窗。
 * - 票据走 fragment 并立刻 replaceState 抹掉，避免进 access log / Referer / 历史。
 * - 申领票据是异步的，必须先同步 window.open 占位，否则 await 后落在点击手势外被拦截。
 */

const TICKET_PARAM = 'ticket';

/** 申领票据的兜底超时：见 `openWithTicket` 的注释 */
const TICKET_TIMEOUT_MS = 3000;

export function readTicketFromHash(hash = typeof location !== 'undefined' ? location.hash : ''): string {
  if (!hash) return '';
  // 先去掉 '#'；写入端做了 encodeURIComponent，URLSearchParams 解码能把 '+' 原样还回来。
  return new URLSearchParams(hash.replace(/^#/, '')).get(TICKET_PARAM) || '';
}

/**
 * 抹掉地址栏与 history 里的票据。用 replaceState 替换当前条目，且**必须保留 history.state**
 * （vue-router 的路由状态存在这里，传 null 会让 push 报警告、滚动位置失真）。
 */
export function clearTicketFromHash(): void {
  if (typeof window === 'undefined') return;
  const url = window.location.pathname + window.location.search;
  const state = window.history.state as Record<string, unknown> | null;
  window.history.replaceState(state ? { ...state, current: url } : null, '', url);
}

/**
 * **同步**读走票据并立刻抹掉。读抹必须在任何 `await` 之前完成，否则路由首跳的 replaceState
 * 可能先把 fragment 换掉，静默退化成「未登录打开」。
 */
export function takeTicketFromHash(): string {
  const ticket = readTicketFromHash();
  if (ticket) clearTicketFromHash();
  return ticket;
}

/**
 * 先同步开占位窗 → 申领票据 → 把占位窗导航过去（§5.1）。
 * 申领返回 null / 抛错 / 超过 TICKET_TIMEOUT_MS → 降级为不带票据打开，避免停在 about:blank。
 * 占位窗被拦时再 window.open 兜底一次。
 * `url` 不带 #ticket=：本函数统一追加并 encodeURIComponent（否则 '+' 会被解码成空格）。
 */
export async function openWithTicket(url: string, getTicket: () => Promise<string | null>): Promise<void> {
  if (typeof window === 'undefined') return;
  const openedWindow = window.open('about:blank', '_blank'); // 同步，保住点击手势
  // .catch 保证 race 不会因 getTicket reject 而中断
  const ticket = await Promise.race([
    getTicket().catch(() => null),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), TICKET_TIMEOUT_MS)),
  ]);
  const target = ticket ? `${url}#${TICKET_PARAM}=${encodeURIComponent(ticket)}` : url;
  if (openedWindow) openedWindow.location.href = target;
  else window.open(target, '_blank');
}
