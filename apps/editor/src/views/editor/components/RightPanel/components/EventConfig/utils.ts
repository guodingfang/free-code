/** 动作摘要文本；接口类动作优先显示数据源名称（找不到回退 id） */
export function actionSummary(action: any, apiNameOf?: (apiId: string) => string | undefined): string {
  const params = action?.params || {};
  if (action?.type === 'message') return `消息提示 · ${params.content || '(空)'}`;
  if (action?.type === 'resetVariable') {
    const paths: string[] = Array.isArray(params.paths) ? params.paths : params.path ? [params.path] : [];
    if (!paths.length) return '重置变量 · (未选变量)';
    const shown = paths.slice(0, 3).join('、');
    return `重置变量 · ${shown}${paths.length > 3 ? ` 等 ${paths.length} 项` : ''}`;
  }
  if (action?.type === 'setVariable') {
    const path = Array.isArray(params.path) ? params.path.join('.') : String(params.path || '');
    if (!path) return '设置变量 · (未选变量)';
    const value = params.value === undefined || params.value === null ? '' : String(params.value);
    return `设置变量 · ${path} = ${value || '(空)'}`;
  }
  const apiId = params.apiId ? String(params.apiId) : '';
  const label = (apiId && apiNameOf?.(apiId)) || apiId || '(未选数据源)';
  return `${action?.type === 'refresh' ? '刷新接口' : '调用接口'} · ${label}`;
}
