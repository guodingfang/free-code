import { buildDependencies } from './dependencies';
import { collectIssues } from './issues';
import { buildMetrics } from './metrics';
import { collectReferences } from './references';
import { scanPage } from './scan';
import type { PageHealth, PageInspectorSnapshot, PageInspectorStyleSet, PageReport } from './types';

export interface AnalyzePageOptions {
  /** 当前模块的样式集目录；不传时不做样式集悬空判定 */
  styleSets?: PageInspectorStyleSet[];
}

/** 页面体检唯一入口：纯函数，只读传入快照，不依赖 Pinia / 组件注册表 / 网络，可脱离编辑器单测 */
export function analyzePage(snapshot: PageInspectorSnapshot, options: AnalyzePageOptions = {}): PageReport {
  const scan = scanPage(snapshot);
  const references = collectReferences(snapshot, scan);
  const dependencies = buildDependencies(snapshot, references, options.styleSets);
  const metrics = buildMetrics(snapshot, scan);
  const issues = collectIssues(snapshot, scan, references, dependencies, options.styleSets);

  const issueCounts = {
    error: issues.filter((issue) => issue.severity === 'error').length,
    warning: issues.filter((issue) => issue.severity === 'warning').length,
    info: issues.filter((issue) => issue.severity === 'info').length,
    total: issues.length,
  };
  const health: PageHealth = issueCounts.error ? 'error' : issueCounts.warning ? 'warning' : 'good';

  return { metrics, dependencies, issues, issueCounts, health };
}
