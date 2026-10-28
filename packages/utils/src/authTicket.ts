/**
 * F-1 票据登录态：URL fragment 里的票据在客户端一侧的读写，以及"申领票据后再开窗"。
 * 背景、契约与取舍见 docs/F1票据登录态实施方案.md。
 *
 * 本文件承载 F-1 客户端面的两个坑，各自**只在这里实现一次**：
 *
 * 1. **票据走 fragment**（§5.3）：写进 query 会进 nginx / 网关 access log、进 `Referer`、
 *    进浏览器历史。用后立刻 `replaceState` 抹掉。
 * 2. **占位开窗**（§5.1）：申领票据是异步的，`await` 之后 `window.open` 已落在点击手势之外
 *    （transient user activation 只保留约 5 秒），慢网络下必然被拦 —— 症状是"点编辑没反应"，
 *    只在网络慢时复现，极易被当成偶发 bug。
 */

const TICKET_PARAM = 'ticket';

/** 申领票据的兜底超时：见 `openWithTicket` 的注释 */
const TICKET_TIMEOUT_MS = 3000;

/** 读 URL fragment 里的票据；没有则返回空串 */
export function readTicketFromHash(hash = typeof location !== 'undefined' ? location.hash : ''): string {
  if (!hash) return '';
  // location.hash 自带 '#'，先去掉。写入端做了 encodeURIComponent（见 openWithTicket），
  // 所以这里用 URLSearchParams 解码是对的：票据里的 '+' 到地址栏时会变成 '%2B'，能原样还回来。
  return new URLSearchParams(hash.replace(/^#/, '')).get(TICKET_PARAM) || '';
}

/**
 * 抹掉地址栏与 history 里的票据。
 *
 * 用 `replaceState`（**替换**当前历史条目，不是追加）而不是给 `location.hash` 赋值，
 * 免得凭空多出一条历史；两端都是 `createWebHistory`，改 fragment 本来就不进路由。
 *
 * **必须保留 `history.state`**：`createWebHistory()` 已经把它的路由状态（`current` /
 * `position` / `back` / `forward`）写在这里了，传 `null` 等于把它清空 —— 之后 vue-router
 * 的 `push` 会因状态缺失而报警告，滚动位置与前进后退判定也跟着失真。所以只改 `current`。
 */
export function clearTicketFromHash(): void {
  if (typeof window === 'undefined') return;
  const url = window.location.pathname + window.location.search;
  const state = window.history.state as Record<string, unknown> | null;
  window.history.replaceState(state ? { ...state, current: url } : null, '', url);
}

/**
 * **同步**读走票据并立刻抹掉地址栏里的它。
 *
 * 读和抹必须同在**任何 `await` 之前**完成，理由是竞态：editor / renderer 的 `main.ts` 里，
 * `app.use(router)` 会启动首次导航，vue-router 随后用干净的目标地址 `replaceState`
 * （`/editor` → 重定向到 `/editor/index`，query 与 fragment 都被换掉）。
 * 只要读之前先 await 过（哪怕是取 pinia），票据就可能已经被路由抹掉 → 静默退化成"未登录打开"，
 * 且只在特定时序下复现。所以这里做成一个不可分割的同步动作，并由启动引导第一个调用。
 */
export function takeTicketFromHash(): string {
  const ticket = readTicketFromHash();
  if (ticket) clearTicketFromHash();
  return ticket;
}

/**
 * 先**同步**开占位窗 → 申领票据 → 把占位窗导航过去（§5.1 的全部内容，三个调用点共用）。
 *
 * - `getTicket` 返回 null / 抛错 → **降级为不带票据打开**：申领失败不该把"打开窗口"这个动作
 *   一起吞掉（§7：editor 仍可用，只是未登录；renderer 对外分享态本来就没有票据）。
 * - `getTicket` 超过 `TICKET_TIMEOUT_MS` 不返回 → 同样降级。没有这条兜底，接口挂起时
 *   用户会盯着一个停在 `about:blank` 的空白标签页，且**没有任何反馈**（`pageApiClient` 没设超时）。
 * - 占位窗自己也被拦（如调用方不在点击手势内）→ 再 `window.open` 兜底试一次。
 * - `url` 不带 `#ticket=`，由本函数统一追加 —— fragment 约定只有这一处实现。
 *   票据做 `encodeURIComponent`：不然值里出现 `+`（base64 变体）时，读取端的
 *   `URLSearchParams` 会把它解码成空格，票据就换不到 token 了。
 */
export async function openWithTicket(url: string, getTicket: () => Promise<string | null>): Promise<void> {
  if (typeof window === 'undefined') return;
  const openedWindow = window.open('about:blank', '_blank'); // 同步，保住点击手势
  // `getTicket` 自身已 catch 的调用点也照常走这里：.catch 保证 race 不会因它 reject 而中断
  const ticket = await Promise.race([
    getTicket().catch(() => null),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), TICKET_TIMEOUT_MS)),
  ]);
  const target = ticket ? `${url}#${TICKET_PARAM}=${encodeURIComponent(ticket)}` : url;
  if (openedWindow) openedWindow.location.href = target;
  else window.open(target, '_blank');
}
