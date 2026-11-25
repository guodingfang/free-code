import { describe, expect, it } from 'vitest';
import {
  isColumnVisible,
  resetColumnVisible,
  tableColumnRows,
  toggleColumnVisible,
} from '../../apps/editor/src/utils/tableColumns';

describe('tableColumnRows · 展示模型', () => {
  it('title 优先，缺失时回落字段名', () => {
    const rows = tableColumnRows([{ field: 'cap', title: '持仓加权均价' }, { field: 'ce' }]);
    expect(rows.map((row) => row.name)).toEqual(['持仓加权均价', 'ce']);
  });

  it('功能列没有 field，用类型名兜底', () => {
    const rows = tableColumnRows([{ type: 'seq' }, { type: 'checkbox' }]);
    expect(rows.map((row) => row.name)).toEqual(['序号', '多选']);
    expect(rows.map((row) => row.typeLabel)).toEqual(['序号', '多选']);
  });

  it('完全没有任何标识时给「列 N」', () => {
    const rows = tableColumnRows([{}]);
    expect(rows[0].name).toBe('列 1');
  });

  it('保留真实下标（排序要落对列），中间非法项不导致下标左移', () => {
    const rows = tableColumnRows([null, { field: 'b', title: 'B' }]);
    expect(rows).toHaveLength(1);
    expect(rows[0].index).toBe(1);
  });

  it('非法输入不抛错', () => {
    expect(tableColumnRows(undefined)).toEqual([]);
    expect(tableColumnRows('oops')).toEqual([]);
    expect(tableColumnRows([3, null])).toEqual([]);
  });

  it('带上显隐状态与固定列信息（visible 恒为布尔，三态看 explicitVisible）', () => {
    const rows = tableColumnRows([{ field: 'a', visible: false, fixed: 'left' }, { field: 'b' }]);
    expect(rows[0]).toMatchObject({ visible: false, fixed: 'left', explicitVisible: true });
    expect(rows[1]).toMatchObject({ visible: true, fixed: '', explicitVisible: false });
  });
});

describe('列显隐 · 三态语义', () => {
  it('未设置按显示处理', () => {
    expect(isColumnVisible({})).toBe(true);
    expect(isColumnVisible(undefined)).toBe(true);
    expect(isColumnVisible({ visible: false })).toBe(false);
  });

  it('toggle：先隐藏再强制显示，不会回到未设置', () => {
    const columns: Array<{ field: string; visible?: boolean }> = [{ field: 'a' }];
    expect(toggleColumnVisible(columns, 0)).toBe(true);
    expect(columns[0].visible).toBe(false);
    expect(toggleColumnVisible(columns, 0)).toBe(true);
    expect(columns[0].visible).toBe(true);
  });

  it('reset 回到「跟随接口」', () => {
    const columns: Array<{ field: string; visible?: boolean }> = [{ field: 'a', visible: true }];
    expect(resetColumnVisible(columns, 0)).toBe(true);
    expect('visible' in columns[0]).toBe(false);
  });

  it('越界与非法结构安全返回 false', () => {
    expect(toggleColumnVisible(undefined, 0)).toBe(false);
    expect(toggleColumnVisible([], 0)).toBe(false);
    expect(toggleColumnVisible([{ field: 'a' }], 3)).toBe(false);
    expect(resetColumnVisible([{ field: 'a' }], 9)).toBe(false);
  });
});
