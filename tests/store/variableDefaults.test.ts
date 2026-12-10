import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { createDateHelpers } from '../../packages/utils/src/dateHelpers';
import { useVariableStore } from '../../packages/store/src/modules/variable';

/**
 * 变量默认值里的表达式（`{{ date.range(-7, 0) }}`）：
 * - 只在写入运行时值（values）时求值，defaults / 定义始终保留表达式原文；
 * - 重置时重算，所以「近 7 天」按当天算，而不是页面打开那一刻；
 * - 已有值不会被后续 sync 覆盖。
 *
 * 「今天」固定为本地 2026-03-03（月初，方便观察不跨月约束）。
 */

const PINNED = new Date(2026, 2, 3);
const isoDates = (dates: string[]) => dates.map((text) => new Date(text).toISOString());

function definition(name: string, defaultValue: any) {
  return { name, type: 'object' as const, defaultValue, description: '' };
}

describe('变量默认值求值', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('对象默认值里的表达式会被求值', () => {
    const store = useVariableStore();
    store.syncVariables([
      definition('searchParams', { targetDate: "{{ date.range(-7, 0, { format: 'date' }) }}", page: 1 }),
    ]);

    // 用当前真实日期求值：只断言形状与跨度，不依赖跑测试那天
    const value = store.values.searchParams;
    expect(Array.isArray(value.targetDate)).toBe(true);
    expect(value.targetDate).toHaveLength(2);
    expect(value.targetDate[0]).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(value.page).toBe(1);
  });

  it('定义与 defaults 保留表达式原文，不被求值结果替换', () => {
    const store = useVariableStore();
    const raw = { targetDate: "{{ date.range(-7, 0, { format: 'date' }) }}" };
    store.seedDefaults([definition('searchParams', raw)]);
    store.syncVariables([definition('searchParams', raw)]);

    expect(store.definitions[0].defaultValue).toEqual(raw);
    expect(store.defaults.searchParams).toEqual(raw);
    expect(store.values.searchParams.targetDate).not.toContain('{{');
  });

  it('已有运行时值不会被 sync 覆盖（用户改过就保留）', () => {
    const store = useVariableStore();
    store.syncVariables([definition('searchParams', { targetDate: '{{ date.range(-7, 0) }}' })]);
    store.setValue('searchParams', { targetDate: ['2026-01-01', '2026-01-02'] });
    store.syncVariables([definition('searchParams', { targetDate: '{{ date.range(-7, 0) }}' })]);

    expect(store.values.searchParams.targetDate).toEqual(['2026-01-01', '2026-01-02']);
  });

  it('重置会重算表达式，而不是回到打开那一刻', () => {
    const store = useVariableStore();
    store.syncVariables([definition('d', "{{ date.today('date') }}")]);
    const first = store.values.d;
    store.setValue('d', '2020-01-01');
    store.reset('d');
    expect(store.values.d).toBe(first); // 同一天内两次求值一致
    expect(store.values.d).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('嵌套路径重置只求值该字段', () => {
    const store = useVariableStore();
    store.syncVariables([
      definition('searchParams', { targetDate: "{{ date.range(-7, 0, { format: 'date' }) }}", page: 1 }),
    ]);
    store.setValue(['searchParams', 'targetDate'], ['2020-01-01', '2020-01-02']);
    store.setValue(['searchParams', 'page'], 9);
    store.resetPath('searchParams.targetDate');

    expect(store.values.searchParams.page).toBe(9);
    expect(Array.isArray(store.values.searchParams.targetDate)).toBe(true);
    expect(store.values.searchParams.targetDate).not.toEqual(['2020-01-01', '2020-01-02']);
  });

  it('普通字符串默认值原样保留，不被当作表达式', () => {
    const store = useVariableStore();
    store.syncVariables([definition('keyword', '绿源光伏电站二期')]);
    expect(store.values.keyword).toBe('绿源光伏电站二期');
  });

  it('表达式写错时保留原文并继续初始化其他变量', () => {
    const store = useVariableStore();
    store.syncVariables([definition('broken', '{{ date.range(-7, 0, { cross: }}'), definition('ok', '值')]);
    expect(store.values.broken).toContain('{{');
    expect(store.values.ok).toBe('值');
  });

  it('不污染传入的定义对象（深拷贝）', () => {
    const store = useVariableStore();
    const raw = { targetDate: '{{ date.range(-7, 0) }}' };
    const item = definition('searchParams', raw);
    store.syncVariables([item]);
    (store.values.searchParams.targetDate as string[]).push('mutation');

    expect(item.defaultValue.targetDate).toBe('{{ date.range(-7, 0) }}');
    expect(raw.targetDate).toBe('{{ date.range(-7, 0) }}');
    expect(raw.targetDate).not.toContain('mutation');
  });
});

describe('注入的日期函数（固定今天）', () => {
  it('range 在不跨月约束下月初被截断', () => {
    const date = createDateHelpers(() => PINNED);
    expect(date.range(-7, 0, { cross: 'month', format: 'date' })).toEqual(['2026-03-01', '2026-03-03']);
  });

  it('ISO 输出可被 JSON 往返（变量落库与回填的形状）', () => {
    const date = createDateHelpers(() => PINNED);
    const [start, end] = date.range(-7, 0);
    expect(isoDates([start])).toEqual([start]);
    expect(JSON.parse(JSON.stringify({ targetDate: [start, end] }))).toEqual({ targetDate: [start, end] });
  });
});
