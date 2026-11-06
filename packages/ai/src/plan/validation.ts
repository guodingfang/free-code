/**
 * 后端校验结果与前端本地校验结果的合并。
 *
 * 两边都要跑：后端只校验「结构 + 引用」，本地 `prepareAiPageSchema` 还会做页面模型归一化；
 * 任一边有 error 都不允许应用，`warnings` 只提示不阻塞。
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
  if (!backend) return local;

  const errors = dedupe([...local.errors, ...(backend.errors || []).map((issue) => toIssue('error', issue))]);
  const warnings = dedupe([...local.warnings, ...(backend.warnings || []).map((issue) => toIssue('warning', issue))]);
  if ((done.result?.repairRounds ?? 0) > 0) {
    warnings.unshift({
      level: 'warning',
      code: 'auto_repaired',
      message: `首次校验未通过，后端已自动修复 ${done.result.repairRounds} 轮`,
    });
  }

  return {
    ...local,
    ok: local.ok && backend.validated !== false && errors.length === 0,
    errors,
    warnings,
    ...(backend.catalogCoverage ? { catalogCoverage: backend.catalogCoverage } : {}),
  };
}
