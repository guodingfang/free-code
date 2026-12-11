import { describe, expect, it } from 'vitest';
import { pageCount, sliceByPage } from '../../packages/components/src/Scene/TablePro/paging';

/**
 * 前端分页：接口返回全量，表格自己切片（对齐目标项目 fx-table 的 `index: {page, pageSize}`）。
 */
const rows = Array.from({ length: 14 }, (_, i) => ({ id: i + 1 }));

describe('sliceByPage', () => {
  it('按页切：14 条 10/页 → 第1页10条、第2页4条', () => {
    expect(sliceByPage(rows, 10, 1)).toHaveLength(10);
    expect(sliceByPage(rows, 10, 2)).toHaveLength(4);
    expect(sliceByPage(rows, 10, 2)[0].id).toBe(11);
  });

  it('pageSize 为 0 / 负数 / 空 → 不分页，原样返回', () => {
    expect(sliceByPage(rows, 0, 1)).toHaveLength(14);
    expect(sliceByPage(rows, -5, 1)).toHaveLength(14);
    expect(sliceByPage(rows, NaN, 1)).toHaveLength(14);
  });

  it('当前页非法 → 收敛到第 1 页', () => {
    expect(sliceByPage(rows, 10, 0)[0].id).toBe(1);
    expect(sliceByPage(rows, 10, -3)[0].id).toBe(1);
    expect(sliceByPage(rows, 10, undefined as any)[0].id).toBe(1);
  });

  it('当前页超过末页 → 收敛到末页（删掉末页数据后不该出现空表）', () => {
    expect(sliceByPage(rows, 10, 99)).toHaveLength(4);
    expect(sliceByPage(rows, 10, 2.7)[0].id).toBe(11);
  });

  it('空数据返回空数组', () => {
    expect(sliceByPage([], 10, 1)).toEqual([]);
  });
});

describe('pageCount', () => {
  it('14 条 10/页 → 2 页', () => {
    expect(pageCount(14, 10)).toBe(2);
  });

  it('整除与空数据都至少 1 页', () => {
    expect(pageCount(20, 10)).toBe(2);
    expect(pageCount(0, 10)).toBe(1);
  });

  it('不分页时返回 1', () => {
    expect(pageCount(14, 0)).toBe(1);
  });
});
