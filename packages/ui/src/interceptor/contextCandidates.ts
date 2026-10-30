/**
 * 表达式「插入变量」候选：静态候选在此构造，页面候选由宿主传入（`packages/ui` 不依赖 `@free-code/store`）。
 */
import type { Phase } from './ruleMeta';

/** 一条可插入的表达式候选 */
export interface ContextCandidate {
  label: string;
  /** 点击后插入的**完整**表达式文本（含 {{ }}） */
  expr: string;
  /** 分组名（面板按组渲染） */
  group: string;
}

/**
 * 变量引用表达式：`vars.2` 会被词法器拆成小数（`vars . 2`），非标识符必须写成 `vars["2"]`。
 */
export const varExpr = (name: string): string =>
  /^[A-Za-z0-9_$]+$/.test(name) ? `{{ vars.${name} }}` : `{{ vars[${JSON.stringify(name)}] }}`;

/** 与页面数据无关的静态候选；上下文口径见 `@free-code/store` 的 buildRuleContext */
export function buildStaticCandidates(phase: Phase, op: string): ContextCandidate[] {
  const list: ContextCandidate[] = [{ label: 'env', expr: '{{ env }}', group: '上下文' }];
  if (phase === 'after') {
    list.push(
      { label: 'data', expr: '{{ data }}', group: '上下文' },
      { label: 'raw', expr: '{{ raw }}', group: '上下文' },
    );
    // row / index 只在 setColumn 的逐行求值里存在（见 interceptors.ts applyAfter）
    if (op === 'setColumn') {
      list.push(
        { label: 'row', expr: '{{ row }}', group: '当前行' },
        { label: 'index', expr: '{{ index }}', group: '当前行' },
      );
    }
  }
  return list;
}

/** 合成页面候选与静态候选，按 group 保序聚合；按 expr 去重（同名变量可能同时出现在变量表与表单字段） */
export function groupCandidates(candidates: ContextCandidate[]): Array<[string, ContextCandidate[]]> {
  const order: string[] = [];
  const groups: Record<string, ContextCandidate[]> = {};
  const seen = new Set<string>();
  candidates.forEach((candidate) => {
    if (seen.has(candidate.expr)) return;
    seen.add(candidate.expr);
    if (!groups[candidate.group]) {
      groups[candidate.group] = [];
      order.push(candidate.group);
    }
    groups[candidate.group].push(candidate);
  });
  return order.map((group) => [group, groups[group]]);
}
