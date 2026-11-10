/**
 * 票据走 fragment 并立即抹掉；占位窗必须同步打开，await 之后会被浏览器拦截。
 */

const TICKET_PARAM = 'ticket';

/** 申领票据的兜底超时：见 `openWithTicket` 的注释 */
const TICKET_TIMEOUT_MS = 3000;

export function readTicketFromHash(hash = typeof location !== 'undefined' ? location.hash : ''): string {
  if (!hash) return '';
  // 写入端做了 encodeURIComponent，URLSearchParams 能把 '+' 还原。
  return new URLSearchParams(hash.replace(/^#/, '')).get(TICKET_PARAM) || '';
}

/**
 * 必须保留 history.state：vue-router 的路由状态存在这里，传 null 会让 push 报警告、滚动位置失真。
 */
export function clearTicketFromHash(): void {
  if (typeof window === 'undefined') return;
  const url = window.location.pathname + window.location.search;
  const state = window.history.state as Record<string, unknown> | null;
  window.history.replaceState(state ? { ...state, current: url } : null, '', url);
}

/** 读与抹必须在任何 await 之前完成，否则路由首跳会先把 fragment 换掉。 */
export function takeTicketFromHash(): string {
  const ticket = readTicketFromHash();
  if (ticket) clearTicketFromHash();
  return ticket;
}

/**
 * 先同步开窗再申领；失败 / 超时降级为无票据打开；URL 不带 `#ticket=`，由这里追加并编码。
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
