/**
 * 表达式「插入变量」候选（值类型为表达式时的下拉源）分两类：静态候选（env / data / raw /
 * row / index）本文件构造；页面候选（变量 / 数据源）由宿主经 prop 传入 ——
 * `packages/ui` 不依赖 `@free-code/store`，拿不到就只显示静态候选。
 * 存储值的生成 / 解析在 ruleMeta/env.ts，不放这里。
 */
import type { Phase } from './ruleMeta';

/** 一条可插入的表达式候选 */
export interface ContextCandidate {
  /** 面板上显示的文字 */
  label: string;
  /** 点击后插入的**完整**表达式文本（含 {{ }}） */
  expr: string;
  /** 分组名（面板按组渲染） */
  group: string;
}

/**
 * 变量引用表达式：纯字母数字下划线走点号，其余（中文 / 空格 / 特殊字符）走括号下标。
 * 与 EventActionDialog 同规则 —— `vars.2` 会被词法器拆成 `vars . 2`（0.2 那种小数判定），
 * 必须写成 `vars["2"]` 才取得到。
 */
export const varExpr = (name: string): string =>
  /^[A-Za-z0-9_$]+$/.test(name) ? `{{ vars.${name} }}` : `{{ vars[${JSON.stringify(name)}] }}`;

/**
 * 静态候选：与页面数据无关的那部分上下文。
 * 上下文口径见 `@free-code/store` 的 buildExpressionContext / buildRuleContext。
 */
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

/**
 * 把宿主给的页面候选 + 静态候选合成面板数据；按 group 保序聚合。
 * 宿主候选先去重（同名变量可能既在变量表又在表单字段里）。
 */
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
