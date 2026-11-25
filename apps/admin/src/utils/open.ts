import type { PreviewEnv, TicketTarget } from '@free-code/types';
// 走子路径而不是 barrel：authTicket 零依赖，barrel 会把 pageApiClient / emotion 一起拖进 admin 的这个工具模块
import { openWithTicket } from '@free-code/utils/authTicket';
import { requestTicketApi } from '@/api';

/** 编辑器 / 渲染器（跨源绝对地址）；地址可用 VITE_EDITOR_URL / VITE_RENDERER_URL 覆盖（部署到不同主机时）。 */
const editorUrl = (import.meta.env.VITE_EDITOR_URL as string) || 'http://192.168.9.123:9538';
const rendererUrl = (import.meta.env.VITE_RENDERER_URL as string) || 'http://192.168.9.123:9540';

/**
 * 申领票据失败返回 null，由 openWithTicket 降级为无票据打开；票据只用于审计，不是访问控制。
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
 * 打开编辑器带票据；开窗在 `openWithTicket` 内同步完成，先 await 会落在点击手势外被拦截。
 */
export function openEditor(pageId: string) {
  void openWithTicket(`${editorUrl}/editor?pageId=${pageId}`, () => ticketFor('editor'));
}

/** 组合组件内容编辑：画布载入资产 content，保存写回组件而不是页面 */
export function openCompositeEditor(componentId: string) {
  void openWithTicket(`${editorUrl}/editor?compositeId=${componentId}`, () => ticketFor('editor'));
}

/** 模板编辑：画布载入模板 schema，保存写回模板而不是页面 */
export function openTemplateEditor(templateId: string) {
  void openWithTicket(`${editorUrl}/editor?templateId=${templateId}`, () => ticketFor('editor'));
}

/**
 * 对外分享返回值不含票据（60s 一次性，复制必失效）；prod 省略 env 保持匿名读取行为。
 */
export function getPreviewUrl(pageId: string, env: PreviewEnv = 'dev') {
  return env === 'prod'
    ? `${rendererUrl}/renderer?pageId=${pageId}`
    : `${rendererUrl}/renderer?pageId=${pageId}&env=${env}`;
}

/** 内部预览：当场开窗，带票据（与上面的「复制分享」是两回事）；dev / test / pre 需要登录态 */
export function openPreview(pageId: string, env: PreviewEnv = 'dev') {
  void openWithTicket(getPreviewUrl(pageId, env), () => ticketFor('renderer'));
}
