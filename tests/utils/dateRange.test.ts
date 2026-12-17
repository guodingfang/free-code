import { describe, expect, it } from 'vitest';
import {
  addDays,
  daysBetween,
  formatDate,
  localMidnight,
  parseCivilDate,
  parseYearStart,
} from '../../packages/utils/src/dateExpr';
import {
  applyRangeLimit,
  businessYearStart,
  isDayDisabled,
  normalizeRangeValue,
  rangeNeedsRewrite,
  resolveRangeLimit,
} from '../../packages/utils/src/dateRangeLimit';
import { createDateHelpers } from '../../packages/utils/src/dateHelpers';
import { evaluateExpression, resolveExpressions } from '../../packages/utils/src/expression';

/**
 * 日期函数与区间约束。约束语义对齐旧系统 `disabledDateBetween({ unit, gap })`：
 * 不能跨年 / 不跨月 / 最长 N 天。所有断言都按浏览器本地时区，用显式日期构造以避免时区漂移。
 */

const civil = (year: number, month: number, day: number) => new Date(year, month - 1, day);

describe('dateExpr 基础', () => {
  it('localMidnight 抹掉时分秒，且不跨日', () => {
    const date = new Date(2026, 2, 3, 23, 59, 59, 999);
    const midnight = localMidnight(date);
    expect(midnight.getHours()).toBe(0);
    expect(midnight.getDate()).toBe(3);
  });

  it('addDays 跨月 / 跨年正确', () => {
    expect(formatDate(addDays(civil(2026, 3, 1), -1), 'date')).toBe('2026-02-28');
    expect(formatDate(addDays(civil(2026, 12, 31), 1), 'date')).toBe('2027-01-01');
    // 2024 是闰年
    expect(formatDate(addDays(civil(2024, 2, 28), 1), 'date')).toBe('2024-02-29');
  });

  it('daysBetween 按本地零点算，不含夏令时误差', () => {
    expect(daysBetween(civil(2026, 10, 15), civil(2026, 10, 22))).toBe(7);
    expect(daysBetween(civil(2026, 10, 22), civil(2026, 10, 15))).toBe(-7);
  });

  it('parseCivilDate 认 YYYY-MM-DD 与带时间的 ISO 串，拒绝非法日期', () => {
    expect(formatDate(parseCivilDate('2026-03-03')!, 'date')).toBe('2026-03-03');
    // 页面存的是「本地零点转 UTC」：+08:00 下 ...T16:00:00Z 实际是本地次日，必须按本地日历日解释
    expect(formatDate(parseCivilDate('2026-10-14T16:00:00.000Z')!, 'date')).toBe('2026-10-15');
    expect(parseCivilDate('2026-02-30')).toBeNull();
    expect(parseCivilDate('not-a-date')).toBeNull();
    expect(parseCivilDate(undefined)).toBeNull();
  });

  it('formatDate 三种输出；iso 是本地零点的 UTC 表示', () => {
    const date = civil(2026, 10, 15);
    expect(formatDate(date, 'date')).toBe('2026-10-15');
    expect(formatDate(date, 'datetime')).toBe('2026-10-15 00:00:00');
    // 时区非 UTC 时秒级部分由本地零点换算而来，这里只校验是合法 ISO
    expect(formatDate(date, 'iso')).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  });

  it('parseYearStart 非法值回落到自然年', () => {
    expect(parseYearStart('04-01')).toEqual({ month: 4, day: 1 });
    expect(parseYearStart('02-29')).toEqual({ month: 2, day: 29 });
    expect(parseYearStart('13-01')).toEqual({ month: 1, day: 1 });
    expect(parseYearStart('02-30')).toEqual({ month: 1, day: 1 });
    expect(parseYearStart(undefined)).toEqual({ month: 1, day: 1 });
  });
});

describe('applyRangeLimit', () => {
  it('不限制时原样返回（传反了自动交换）', () => {
    const limited = applyRangeLimit(civil(2026, 3, 10), civil(2026, 3, 3));
    expect(formatDate(limited.start, 'date')).toBe('2026-03-03');
    expect(formatDate(limited.end, 'date')).toBe('2026-03-10');
  });

  it('不跨月：起点被截到终点所在月 1 日', () => {
    const limited = applyRangeLimit(civil(2026, 2, 25), civil(2026, 3, 3), { cross: 'month' });
    expect(formatDate(limited.start, 'date')).toBe('2026-03-01');
    expect(formatDate(limited.end, 'date')).toBe('2026-03-03');
  });

  it('不跨月：同月内不动', () => {
    const limited = applyRangeLimit(civil(2026, 3, 1), civil(2026, 3, 8), { cross: 'month' });
    expect(formatDate(limited.start, 'date')).toBe('2026-03-01');
  });

  it('不跨年（自然年）：起点被截到当年 1 月 1 日', () => {
    const limited = applyRangeLimit(civil(2025, 12, 28), civil(2026, 1, 2), { cross: 'year' });
    expect(formatDate(limited.start, 'date')).toBe('2026-01-01');
  });

  it('不跨年（业务年度 04-01）：4 月 2 截到 4 月 1；5 月 10 不截', () => {
    const early = applyRangeLimit(civil(2026, 3, 30), civil(2026, 4, 2), { cross: 'year', yearStart: '04-01' });
    expect(formatDate(early.start, 'date')).toBe('2026-04-01');

    const later = applyRangeLimit(civil(2026, 5, 3), civil(2026, 5, 10), { cross: 'year', yearStart: '04-01' });
    expect(formatDate(later.start, 'date')).toBe('2026-05-03');
  });

  it('最大跨度含首尾：7 天 → 起点 = 终点 - 6', () => {
    const limited = applyRangeLimit(civil(2026, 3, 1), civil(2026, 3, 20), { maxSpanDays: 7 });
    expect(formatDate(limited.start, 'date')).toBe('2026-03-14');
    expect(daysBetween(limited.start, limited.end)).toBe(6);
  });

  it('maxSpanDays 小于 1 视为 1 天', () => {
    const limited = applyRangeLimit(civil(2026, 3, 1), civil(2026, 3, 20), { maxSpanDays: 0 });
    expect(daysBetween(limited.start, limited.end)).toBe(0);
  });

  it('先 cross 后 maxSpan：跨月裁剪优先，不会被最大跨度拉回上个月', () => {
    const limited = applyRangeLimit(civil(2026, 2, 1), civil(2026, 3, 3), { cross: 'month', maxSpanDays: 30 });
    // 先截到 3-01；30 天窗口起点是 2-02，但 2 月已被 cross 排除
    expect(formatDate(limited.start, 'date')).toBe('2026-03-01');
  });

  it('顺序颠倒会出错的反例：单靠 maxSpan 会落回上个月', () => {
    const limited = applyRangeLimit(civil(2026, 2, 1), civil(2026, 3, 3), { maxSpanDays: 40 });
    expect(formatDate(limited.start, 'date')).toBe('2026-02-01');
  });

  it('非法日期回落到今天，不抛错', () => {
    const limited = applyRangeLimit(new Date('bad'), new Date('bad'));
    expect(Number.isNaN(limited.start.getTime())).toBe(false);
  });

  it('resolveRangeLimit 收敛非法选项', () => {
    expect(resolveRangeLimit({ cross: 'day' as any }).cross).toBe('none');
    // ≤0 是被显式设置过，按 1 天收敛；只有 undefined / NaN 才是不限制
    expect(resolveRangeLimit({ maxSpanDays: -5 }).maxSpanDays).toBe(1);
    expect(resolveRangeLimit({ maxSpanDays: undefined }).maxSpanDays).toBeUndefined();
    expect(resolveRangeLimit({ maxSpanDays: 7.8 }).maxSpanDays).toBe(7);
  });
});

describe('businessYearStart', () => {
  it('自然年分界', () => {
    expect(formatDate(businessYearStart(civil(2026, 5, 10), { month: 1, day: 1 }), 'date')).toBe('2026-01-01');
  });

  it('4 月起算：3 月属于上一年度，4 月起用当年', () => {
    expect(formatDate(businessYearStart(civil(2026, 3, 15), { month: 4, day: 1 }), 'date')).toBe('2025-04-01');
    expect(formatDate(businessYearStart(civil(2026, 4, 1), { month: 4, day: 1 }), 'date')).toBe('2026-04-01');
  });
});

describe('isDayDisabled（选择器侧）', () => {
  it('未选起点、或两侧都选完时不限制', () => {
    expect(isDayDisabled(civil(2026, 3, 10), null, null, { cross: 'month' })).toBe(false);
    expect(isDayDisabled(civil(2026, 3, 10), civil(2026, 3, 5), civil(2026, 3, 8), { cross: 'month' })).toBe(false);
  });

  it('不跨月：跨月的日期不可选，同月可选', () => {
    const start = civil(2026, 3, 1);
    expect(isDayDisabled(civil(2026, 2, 28), start, null, { cross: 'month' })).toBe(true);
    expect(isDayDisabled(civil(2026, 3, 3), start, null, { cross: 'month' })).toBe(false);
  });

  it('最长 7 天：第 8 天起不可选（含首尾）', () => {
    const start = civil(2026, 3, 1);
    expect(isDayDisabled(civil(2026, 3, 7), start, null, { maxSpanDays: 7 })).toBe(false);
    expect(isDayDisabled(civil(2026, 3, 8), start, null, { maxSpanDays: 7 })).toBe(true);
  });

  it('起点本身可选', () => {
    expect(isDayDisabled(civil(2026, 3, 1), civil(2026, 3, 1), null, { maxSpanDays: 1 })).toBe(false);
  });
});

describe('date 命名空间（表达式里实际用的接口）', () => {
  const pinned = createDateHelpers(() => new Date(2026, 2, 3)); // 2026-03-03 本地

  it('today / offset 按本地零点给出 ISO', () => {
    expect(pinned.today('date')).toBe('2026-03-03');
    expect(pinned.offset(-1, 'date')).toBe('2026-03-02');
    expect(pinned.offset(-7, 'date')).toBe('2026-02-24');
  });

  it('range(-7, 0) 是 d-7 ~ d（含首尾 8 天）', () => {
    expect(pinned.range(-7, 0, { format: 'date' })).toEqual(['2026-02-24', '2026-03-03']);
  });

  it('range 支持日期串作为端点', () => {
    expect(pinned.range('2026-03-01', '2026-03-05', { format: 'date' })).toEqual(['2026-03-01', '2026-03-05']);
  });

  it('不跨月约束在月初生效', () => {
    // 2026-03-03 往前 7 天会落到 2 月，按不跨月截到 3-01
    expect(pinned.range(-7, 0, { cross: 'month', format: 'date' })).toEqual(['2026-03-01', '2026-03-03']);
  });

  it('不跨年 + 业务年度 04-01', () => {
    const may = createDateHelpers(() => new Date(2026, 4, 10));
    // 5-10 往前 30 天是 4-10，已在本业务年度内，不裁剪
    expect(may.range(-30, 0, { cross: 'year', yearStart: '04-01', format: 'date' })).toEqual([
      '2026-04-10',
      '2026-05-10',
    ]);
    // 往前 60 天会落到上一业务年度，截到 4-01
    expect(may.range(-60, 0, { cross: 'year', yearStart: '04-01', format: 'date' })).toEqual([
      '2026-04-01',
      '2026-05-10',
    ]);
  });

  it('最大跨度同时生效', () => {
    expect(pinned.range(-30, 0, { maxSpanDays: 5, format: 'date' })).toEqual(['2026-02-27', '2026-03-03']);
  });

  it('认不出的端点回落今天', () => {
    expect(pinned.range('bogus', 0, { format: 'date' })).toEqual(['2026-03-03', '2026-03-03']);
  });

  it('默认输出是 ISO，可被 JSON 序列化后原样回填', () => {
    const [start, end] = pinned.range(-7, 0);
    expect(start).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(JSON.parse(JSON.stringify([start, end]))).toEqual([start, end]);
  });

  it('startOfMonth / startOfYear', () => {
    expect(pinned.startOfMonth(0, 'date')).toBe('2026-03-01');
    expect(pinned.startOfMonth(-1, 'date')).toBe('2026-02-01');
    expect(pinned.startOfYear('date')).toBe('2026-01-01');
  });

  it('monthRange：本月 / 上月，月末按真实天数', () => {
    expect(pinned.monthRange(0, { format: 'date' })).toEqual(['2026-03-01', '2026-03-31']);
    expect(pinned.monthRange(-1, { format: 'date' })).toEqual(['2026-02-01', '2026-02-28']);
    const leap = createDateHelpers(() => new Date(2024, 4, 15));
    expect(leap.monthRange(-1, { format: 'date' })).toEqual(['2024-04-01', '2024-04-30']);
    const jan = createDateHelpers(() => new Date(2026, 0, 10));
    // 跨年取上月：2026-01 的上月是 2025-12
    expect(jan.monthRange(-1, { format: 'date' })).toEqual(['2025-12-01', '2025-12-31']);
  });

  it('yearToDate：年初到今天，受不跨年约束影响', () => {
    expect(pinned.yearToDate({ format: 'date' })).toEqual(['2026-01-01', '2026-03-03']);
    // yearToDate 是「自然年年初至今」；cross 只收缩不扩展 —— 1-01 已晚于业务年度起点 04-01，故不裁剪
    const fiscal = createDateHelpers(() => new Date(2026, 1, 10));
    expect(fiscal.yearToDate({ cross: 'year', yearStart: '04-01', format: 'date' })).toEqual([
      '2026-01-01',
      '2026-02-10',
    ]);
  });

  it('isDisabled 与选择器同一份规则', () => {
    expect(pinned.isDisabled('2026-03-08', '2026-03-01', null, { maxSpanDays: 7 })).toBe(true);
    expect(pinned.isDisabled('2026-03-07', '2026-03-01', null, { maxSpanDays: 7 })).toBe(false);
  });
});

describe('引擎端到端（约束写成对象字面量参数）', () => {
  // 方案前提：表达式引擎要能解析 `{ cross: 'month' }` 这种对象字面量，否则约束只能靠位置参数
  const context = { date: createDateHelpers(() => new Date(2026, 2, 3)) };

  it('能解析带对象参数的 range', () => {
    expect(evaluateExpression("date.range(-7, 0, { cross: 'month', format: 'date' })", context)).toEqual([
      '2026-03-01',
      '2026-03-03',
    ]);
  });

  it('不带参数/选项时走默认（ISO）', () => {
    const result = evaluateExpression('date.range(-7, 0)', context) as string[];
    expect(result).toHaveLength(2);
    expect(result[0]).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('resolveExpressions 处理嵌在对象里的表达式（变量默认值的真实形状）', () => {
    const defaultValue = {
      targetDate: "{{ date.range(-7, 0, { cross: 'month', format: 'date' }) }}",
      page: 1,
      keyword: '原样保留',
    };
    expect(resolveExpressions(defaultValue, context)).toEqual({
      targetDate: ['2026-03-01', '2026-03-03'],
      page: 1,
      keyword: '原样保留',
    });
  });

  it('表达式写错时保留原文，不抛错', () => {
    const broken = '{{ date.range(-7, 0, { cross: }}';
    expect(resolveExpressions({ targetDate: broken }, context)).toEqual({ targetDate: broken });
  });
});

describe('rangeNeedsRewrite', () => {
  it('日期天不同才写回', () => {
    expect(rangeNeedsRewrite(['2026-03-01', '2026-03-03'], ['2026-03-01', '2026-03-02'])).toBe(true);
    expect(rangeNeedsRewrite(['2026-03-01', '2026-03-03'], null)).toBe(false);
    expect(rangeNeedsRewrite('nope', ['2026-03-01', '2026-03-03'])).toBe(false);
  });

  it('本地零点的 ISO（页面上真实存的形状）不会被改写', () => {
    const localMidnightIso = [new Date(2026, 2, 1).toISOString(), new Date(2026, 2, 3).toISOString()];
    const next = normalizeRangeValue(localMidnightIso, {});
    expect(rangeNeedsRewrite(localMidnightIso, next)).toBe(false);
  });
});

describe('normalizeRangeValue（组件读入值时收敛）', () => {
  it('超过最大跨度时把起点往后收，天不变则无需写回', () => {
    const value = ['2026-03-01T00:00:00.000Z', '2026-03-20T00:00:00.000Z'];
    const next = normalizeRangeValue(value, { rangeLimit: { maxSpanDays: 7 } });
    expect(next).not.toBeNull();
    // 终点那「天」不变（ISO 会被归一到本地零点，仅时区表示不同）
    expect(formatDate(parseCivilDate(next![1])!, 'date')).toBe('2026-03-20');
    expect(formatDate(parseCivilDate(next![0])!, 'date')).toBe('2026-03-14');
    expect(rangeNeedsRewrite(value, next)).toBe(true);
  });

  it('按 valueFormat = YYYY-MM-DD 输出，不长出 ISO', () => {
    const next = normalizeRangeValue(['2026-03-01T00:00:00.000Z', '2026-03-02T00:00:00.000Z'], {
      valueFormat: 'YYYY-MM-DD',
    });
    expect(next).toEqual(['2026-03-01', '2026-03-02']);
  });

  it('没配 valueFormat 时按 ISO 输出，且天不变就不写回（不因时区表示改用户数据）', () => {
    const value = ['2026-03-01T00:00:00.000Z', '2026-03-02T00:00:00.000Z'];
    const next = normalizeRangeValue(value, {})!;
    expect(next[0]).toMatch(/T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(formatDate(parseCivilDate(next[0])!, 'date')).toBe('2026-03-01');
    expect(rangeNeedsRewrite(value, next)).toBe(false);
  });

  it('配了不跨月：跨月默认值被截到目标月', () => {
    const next = normalizeRangeValue(['2026-02-24', '2026-03-03'], { rangeLimit: { cross: 'month' } });
    expect(next).toEqual(['2026-03-01', '2026-03-03']);
  });

  it('非两元素数组 / 解析不出日期时返回 null（不干预）', () => {
    expect(normalizeRangeValue(undefined)).toBeNull();
    expect(normalizeRangeValue(['2026-03-01'])).toBeNull();
    expect(normalizeRangeValue(['bogus', '2026-03-01'])).toBeNull();
  });

  it('符合约束时不触发写回（幂等，不会反复写变量）', () => {
    const value = ['2026-03-01', '2026-03-03'];
    const next = normalizeRangeValue(value, { rangeLimit: { cross: 'month', maxSpanDays: 7 } });
    expect(next).toEqual(value);
    expect(rangeNeedsRewrite(value, next)).toBe(false);
  });
});

describe('date.addDays / date.hour（交易日历用）', () => {
  const fixedNow = () => new Date(2026, 11, 17, 10, 5, 0);

  it('按传入的日期串加减天数，返回 date 格式', () => {
    const helpers = createDateHelpers(fixedNow);
    expect(helpers.addDays('2026-12-17', -1, 'date')).toBe('2026-12-16');
    expect(helpers.addDays('2026-12-31', 1, 'date')).toBe('2027-01-01');
    expect(helpers.addDays('2026-02-28', 1, 'date')).toBe('2026-03-01');
    expect(helpers.addDays('2024-02-28', 1, 'date')).toBe('2024-02-29');
  });

  it('数字参数仍按相对今天解释，缺省格式输出 iso 本地零点', () => {
    const helpers = createDateHelpers(fixedNow);
    expect(helpers.addDays(0, 6, 'date')).toBe('2026-12-23');
    expect(helpers.addDays('2026-12-17', 1)).toBe(new Date(2026, 11, 18).toISOString());
  });

  it('hour 取当前小时并补零', () => {
    expect(createDateHelpers(fixedNow).hour()).toBe('10');
    expect(createDateHelpers(() => new Date(2026, 11, 17, 7, 59)).hour()).toBe('07');
  });

  it('表达式内可直接调用 date.addDays(vars.xxx)', () => {
    const helpers = createDateHelpers(fixedNow);
    const resolved = resolveExpressions("{{ date.addDays(vars.weatherDate, 6, 'date') }}", {
      date: helpers,
      vars: { weatherDate: '2026-12-17' },
    });
    expect(resolved).toBe('2026-12-23');
  });
});
