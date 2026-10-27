/** 动作摘要文本 */
export function actionSummary(action: any): string {
  const params = action?.params || {};
  if (action?.type === 'message') return `消息提示 · ${params.content || '(空)'}`;
  if (action?.type === 'resetVariable') {
    const paths: string[] = Array.isArray(params.paths) ? params.paths : params.path ? [params.path] : [];
    if (!paths.length) return '重置变量 · (未选变量)';
    const shown = paths.slice(0, 3).join('、');
    return `重置变量 · ${shown}${paths.length > 3 ? ` 等 ${paths.length} 项` : ''}`;
  }
  return `${action?.type === 'refresh' ? '刷新接口' : '调用接口'} · ${params.apiId || '(未选数据源)'}`;
}
