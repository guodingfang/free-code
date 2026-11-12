/**
 * 后端与本地校验都要跑；任一 error 不允许应用，warnings 只提示不阻塞。
 */
import type { AiChatIssue, AiChatValidation } from '../types';
import type { AiStreamDone } from '../stream/types';
import type { ValidationIssue } from './types';

function toIssue(level: 'error' | 'warning', issue: ValidationIssue): AiChatIssue {
  return {
    level,
    code: issue.code || 'backend_validation',
    message: issue.message || issue.code || '校验未通过',
    ...(issue.path ? { path: issue.path } : {}),
    ...(issue.elementId ? { elementId: issue.elementId } : {}),
  };
}

/** 同一问题可能被两边各报一次（如 UNKNOWN_COMPONENT），按结构去重 */
function dedupe(issues: AiChatIssue[]): AiChatIssue[] {
  const seen = new Set<string>();
  return issues.filter((issue) => {
    const key = [issue.level, issue.code, issue.elementId || '', issue.path || '', issue.message].join('|');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function mergeBackendValidation(local: AiChatValidation, done: AiStreamDone): AiChatValidation {
  const backend = done?.result?.validation;
  // 结构化 warning 与 validation 是两条独立通道：没有后端校验结果时也要展示
  const structuredWarnings: AiChatIssue[] = (done?.result?.structuredWarnings || []).map((warning) => ({
    level: 'warning',
    code: warning.code || 'structured_warning',
    message: warning.message || warning.code || '生成结果需要复核',
  }));
  if (!backend && !structuredWarnings.length) return local;

  const errors = dedupe([...local.errors, ...(backend?.errors || []).map((issue) => toIssue('error', issue))]);
  const warnings = dedupe([
    ...local.warnings,
    ...(backend?.warnings || []).map((issue) => toIssue('warning', issue)),
    ...structuredWarnings,
  ]);
  if ((done.result?.repairRounds ?? 0) > 0) {
    warnings.unshift({
      level: 'warning',
      code: 'auto_repaired',
      message: `首次校验未通过，后端已自动修复 ${done.result.repairRounds} 轮`,
    });
  }

  return {
    ...local,
    ok: local.ok && backend?.validated !== false && errors.length === 0,
    errors,
    warnings,
    ...(backend?.catalogCoverage ? { catalogCoverage: backend.catalogCoverage } : {}),
  };
}
