import { describe, expect, it } from 'vitest';
import {
  buildCalendarTypeMap,
  formatCalendarDate,
  formatCalendarMonthKey,
  normalizeCalendarMap,
  resolveCalendarCellHeight,
} from '../../packages/components/src/Functional/Calendar/logic';

describe('Calendar 日期与单元格高度', () => {
  it('日期按本地时区格式化为 YYYY-MM-DD，不转 UTC', () => {
    expect(formatCalendarDate(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(formatCalendarMonthKey(new Date(2026, 11, 17))).toBe('2026-12');
  });

  it('按当月行数自动取单元格高度', () => {
    expect(resolveCalendarCellHeight(new Date(2026, 7, 17))).toBe('100px'); // 31 天、周六起 → 6 行
    expect(resolveCalendarCellHeight(new Date(2025, 10, 17))).toBe('100px'); // 30 天、周六起 → 6 行
    expect(resolveCalendarCellHeight(new Date(2026, 3, 17))).toBe('122px'); // 30 天、周三起 → 5 行
    expect(resolveCalendarCellHeight(new Date(2026, 0, 17))).toBe('122px'); // 31 天、周四起 → 5 行
    expect(resolveCalendarCellHeight(new Date(2026, 1, 17))).toBe('156px'); // 28 天、周日起 → 4 行
    expect(resolveCalendarCellHeight(new Date(2028, 1, 17))).toBe('122px'); // 闰年 2 月 29 天、周二起 → 5 行
  });

  it('显式配置的单元格高度优先，纯数字补成 px', () => {
    expect(resolveCalendarCellHeight(new Date(2026, 0, 17), '88')).toBe('88px');
    expect(resolveCalendarCellHeight(new Date(2026, 0, 17), '7rem')).toBe('7rem');
    expect(resolveCalendarCellHeight(new Date(2026, 0, 17), '')).toBe('122px');
  });
});

describe('Calendar 类型映射与数据归一', () => {
  it('数字与字符串类型值都能匹配，缺省标签回落类型值', () => {
    const map = buildCalendarTypeMap([
      { value: 1, label: '年度', backgroundColor: 'rgba(1,2,3,.1)', color: '#123' },
      { value: '8', backgroundColor: '', color: '' },
      null,
      { label: '缺值' },
    ]);
    expect(map['1']).toEqual({
      value: '1',
      label: '年度',
      backgroundColor: 'rgba(1,2,3,.1)',
      color: '#123',
    });
    expect(map['8']).toEqual({ value: '8', label: '8', backgroundColor: '', color: '' });
    expect(Object.keys(map)).toEqual(['1', '8']);
  });

  it('接口对象 / 静态 JSON 都归一成日期 → 字符串数组，非数组值包成单元素', () => {
    expect(normalizeCalendarMap({ '2026-12-01': [8, 9], '2026-12-02': 4, '2026-12-03': [] })).toEqual({
      '2026-12-01': ['8', '9'],
      '2026-12-02': ['4'],
    });
    expect(normalizeCalendarMap('{"2026-12-01":[1]}')).toEqual({ '2026-12-01': ['1'] });
    expect(normalizeCalendarMap('not-json')).toEqual({});
    expect(normalizeCalendarMap(null)).toEqual({});
  });

  it('配置 dataField 时从嵌套字段取日历对象', () => {
    expect(normalizeCalendarMap({ result: { map: { '2026-12-01': [8] } } }, 'result.map')).toEqual({
      '2026-12-01': ['8'],
    });
    expect(normalizeCalendarMap({ result: {} }, 'result.map')).toEqual({});
  });
});
