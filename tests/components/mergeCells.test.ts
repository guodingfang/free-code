import { describe, expect, it } from 'vitest';
import {
  buildSpanMethod,
  collectMergeFields,
  resolveMergeField,
  resolveRowSpan,
} from '../../packages/components/src/Scene/TablePro/mergeCells';

/**
 * 合并单元格：相邻同值的行纵向合并（目标项目结算报表的 span-method 语义）。
 */
const rows = [
  { unit: 'A', period: '1月', amount: 1 },
  { unit: 'A', period: '2月', amount: 2 },
  { unit: 'B', period: '1月', amount: 3 },
  { unit: 'B', period: '2月', amount: 4 },
  { unit: 'B', period: '3月', amount: 5 },
  { unit: 'C', period: '1月', amount: 6 },
];

describe('resolveRowSpan', () => {
  it('组的第一行返回整组行数，组内其余行返回 0', () => {
    expect(resolveRowSpan(rows, 'unit', 0)).toBe(2);
    expect(resolveRowSpan(rows, 'unit', 1)).toBe(0);
    expect(resolveRowSpan(rows, 'unit', 2)).toBe(3);
    expect(resolveRowSpan(rows, 'unit', 3)).toBe(0);
    expect(resolveRowSpan(rows, 'unit', 4)).toBe(0);
    expect(resolveRowSpan(rows, 'unit', 5)).toBe(1);
  });

  it('没有相邻重复值时每行都是 1（不合并）', () => {
    expect(rows.map((_, i) => resolveRowSpan(rows, 'period', i))).toEqual([1, 1, 1, 1, 1, 1]);
  });

  it('字段缺失 / 越界时返回 1，不抛错', () => {
    expect(resolveRowSpan(rows, '', 0)).toBe(1);
    expect(resolveRowSpan(rows, 'unit', -1)).toBe(1);
    expect(resolveRowSpan(rows, 'unit', 99)).toBe(1);
    expect(resolveRowSpan(undefined as any, 'unit', 0)).toBe(1);
  });

  it('空值也参与合并（原项目按值比较，没有特殊处理空）', () => {
    const withEmpty = [{ v: null }, { v: null }, { v: 'x' }];
    expect(resolveRowSpan(withEmpty, 'v', 0)).toBe(2);
    expect(resolveRowSpan(withEmpty, 'v', 1)).toBe(0);
    expect(resolveRowSpan(withEmpty, 'v', 2)).toBe(1);
  });
});

describe('resolveMergeField / collectMergeFields', () => {
  it('没开 mergeSame 就不是合并列', () => {
    expect(resolveMergeField({ field: 'unit' })).toBe('');
    expect(resolveMergeField({ field: 'unit', mergeSame: false })).toBe('');
  });

  it('开了默认按自己的 field，配了 mergeBy 就用它', () => {
    expect(resolveMergeField({ field: 'unit', mergeSame: true })).toBe('unit');
    expect(resolveMergeField({ field: 'unit', mergeSame: true, mergeBy: 'tenantId' })).toBe('tenantId');
  });

  it('能收集到多级表头里的合并列', () => {
    const columns = [
      { field: 'a', mergeSame: true },
      { title: '组', children: [{ field: 'b', mergeSame: true }, { field: 'c' }] },
    ];
    expect(collectMergeFields(columns)).toEqual(['a', 'b']);
  });
});

describe('buildSpanMethod', () => {
  it('没有合并列时返回 undefined（不参与 vxe 渲染分支）', () => {
    expect(buildSpanMethod([{ field: 'a' }], () => rows)).toBeUndefined();
  });

  it('按列 field 找到合并字段并算出跨度', () => {
    const span = buildSpanMethod([{ field: 'unit', mergeSame: true }], () => rows)!;
    expect(span({ column: { field: 'unit' }, rowIndex: 0 })).toEqual({ rowspan: 2, colspan: 1 });
    expect(span({ column: { field: 'unit' }, rowIndex: 1 })).toEqual({ rowspan: 0, colspan: 0 });
  });

  it('没配合并的列原样返回 1/1', () => {
    const span = buildSpanMethod([{ field: 'unit', mergeSame: true }, { field: 'amount' }], () => rows)!;
    expect(span({ column: { field: 'amount' }, rowIndex: 1 })).toEqual({ rowspan: 1, colspan: 1 });
  });

  it('数据是 getter：换一页数据后跨度跟着变（闭包不能锁首帧）', () => {
    let current: any[] = rows;
    const span = buildSpanMethod([{ field: 'unit', mergeSame: true }], () => current)!;
    expect(span({ column: { field: 'unit' }, rowIndex: 0 })).toEqual({ rowspan: 2, colspan: 1 });
    current = [{ unit: 'X' }, { unit: 'Y' }];
    expect(span({ column: { field: 'unit' }, rowIndex: 0 })).toEqual({ rowspan: 1, colspan: 1 });
  });

  it('mergeBy 指向别的字段时按那个字段合并', () => {
    const byTenant = [
      { unit: 'A', tenantId: 't1' },
      { unit: 'B', tenantId: 't1' },
    ];
    const span = buildSpanMethod([{ field: 'unit', mergeSame: true, mergeBy: 'tenantId' }], () => byTenant)!;
    expect(span({ column: { field: 'unit' }, rowIndex: 0 })).toEqual({ rowspan: 2, colspan: 1 });
  });
});
