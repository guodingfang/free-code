/**
 * 打开编辑器 / 渲染器（跨源绝对地址）。
 * 数据由 HTTP mock-server(4000) 共享，无需同源代理；
 * 地址可通过 VITE_EDITOR_URL / VITE_RENDERER_URL 覆盖（部署到不同主机时）。
 */
const editorUrl = (import.meta.env.VITE_EDITOR_URL as string) || 'http://192.168.9.123:9538';
const rendererUrl = (import.meta.env.VITE_RENDERER_URL as string) || 'http://192.168.9.123:9540';

export function openEditor(pageId: string) {
  window.open(`${editorUrl}/editor?pageId=${pageId}`, '_blank');
}

/** 渲染器预览地址（详情弹窗里复制分享用） */
export function getPreviewUrl(pageId: string) {
  return `${rendererUrl}/renderer?pageId=${pageId}`;
}

export function openPreview(pageId: string) {
  window.open(getPreviewUrl(pageId), '_blank');
}
