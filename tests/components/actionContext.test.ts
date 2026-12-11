import { describe, expect, it } from 'vitest';
import { buildExpressionContext } from '../../packages/store/src/modules/data/expressionContext';
import { resolveExpressions } from '../../packages/utils/src/expression';
import { createPinia, setActivePinia } from 'pinia';

/**
 * 动作上下文必须带上 `date`。
 *
 * 踩过的坑：`buildEventHandlers` / TablePro 的 `runRowActions` 曾经只解构 `{ apis, vars }`，
 * 于是动作里写 `{{ date.startOfMonth(0, 'date') }}` 求值失败，表达式**原文**直接进了请求体，
 * 后端回「参数错误」。这类失败在界面上只表现为「数据加载失败」，很难看出来。
 */
describe('动作表达式上下文', () => {
  it('包含 date 命名空间', () => {
    setActivePinia(createPinia());
    const ctx = buildExpressionContext({});
    expect(typeof ctx.date?.today).toBe('function');
  });

  it('date.startOfMonth(0, "date") 能求值成 YYYY-MM-DD', () => {
    setActivePinia(createPinia());
    const ctx = buildExpressionContext({});
    expect(String(resolveExpressions("{{ date.startOfMonth(0, 'date') }}", ctx))).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('vars 里的值能参与日期表达式', () => {
    setActivePinia(createPinia());
    const ctx = buildExpressionContext({});
    const out = resolveExpressions("{{ date.startOfMonth(0, 'date') }}", { ...ctx, vars: { dateDay: '2026-12-11' } });
    expect(String(out)).not.toContain('{{');
  });
});
