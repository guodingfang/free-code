import type { TicketTarget } from '@free-code/types';
// 走子路径而不是 barrel：authTicket 零依赖，barrel 会把 HttpClient / emotion 一起拖进 admin 的这个工具模块
import { openWithTicket } from '@free-code/utils/authTicket';
import { requestTicketApi } from '@/api';

/**
 * 打开编辑器 / 渲染器（跨源绝对地址）。
 * 数据由 HTTP mock-server(4000) 共享，无需同源代理；
 * 地址可通过 VITE_EDITOR_URL / VITE_RENDERER_URL 覆盖（部署到不同主机时）。
 */
const editorUrl = (import.meta.env.VITE_EDITOR_URL as string) || 'http://192.168.9.123:9538';
const rendererUrl = (import.meta.env.VITE_RENDERER_URL as string) || 'http://192.168.9.123:9540';

/**
 * 申领票据：拿不到就返回 null，由 `openWithTicket` 降级为**不带票据打开**
 * （申领失败不该连"打开窗口"这个动作一起吞掉，见 F1 §7）。
 * 注意票据只用于审计与受众标记，不是访问控制（F1 §3.5）。
 */
async function ticketFor(target: TicketTarget): Promise<string | null> {
  try {
    return (await requestTicketApi(target))?.ticket ?? null;
  } catch {
    // 传输层错误这里**故意不提示**：降级为不带票据打开比弹错误更符合预期（见上方注释）
    return null;
  }
}

/**
 * 打开编辑器（内部入口）：带票据，打开即已登录。
 * 占位开窗在 `openWithTicket` 内同步完成——申领票据是异步的，先 `await` 再 `window.open`
 * 会落在点击手势之外，慢网络下必被拦截（F1 §5.1）。
 */
export function openEditor(pageId: string) {
  void openWithTicket(`${editorUrl}/editor?pageId=${pageId}`, () => ticketFor('editor'));
}

/**
 * 渲染器预览地址（详情弹窗里复制分享用）。
 * **对外分享轨：返回值不含票据，也不得加**（F1 §1.3）——票据 60s 一次性，复制出去必然失效。
 */
export function getPreviewUrl(pageId: string) {
  return `${rendererUrl}/renderer?pageId=${pageId}`;
}

/** 内部预览：当场开窗，带票据（与上面的"复制分享"是两回事） */
export function openPreview(pageId: string) {
  void openWithTicket(getPreviewUrl(pageId), () => ticketFor('renderer'));
}
