import { describe, expect, it } from 'vitest';
import {
  pickBoundRows,
  resolveDescriptionItems,
  resolveListRows,
} from '../../packages/components/src/Functional/shared/recordRows';

describe('pickBoundRows', () => {
  it('returns nothing when the component is not bound to an api', () => {
    expect(pickBoundRows(false, [{ id: 1 }])).toEqual([]);
  });

  it('accepts a bare array and drops null / scalar entries', () => {
    expect(pickBoundRows(true, [{ id: 1 }, null, 2, 'x'])).toEqual([{ id: 1 }]);
  });

  it('reads the configured dataField from an object payload', () => {
    expect(pickBoundRows(true, { rows: [{ id: 1 }] }, 'rows')).toEqual([{ id: 1 }]);
    expect(pickBoundRows(true, { rows: 'text' }, 'rows')).toEqual([]);
  });
});

describe('resolveDescriptionItems', () => {
  it('reads fields from the first data row and keeps static values without a field', () => {
    const items = [
      { label: '订单号', field: 'orderNo' },
      { label: '类型', value: '销售单' },
    ];
    expect(resolveDescriptionItems(items, { orderNo: 'SO-1' })).toEqual([
      { label: '订单号', value: 'SO-1', span: 1 },
      { label: '类型', value: '销售单', span: 1 },
    ]);
  });

  it('derives items from scalar row fields when no items are configured', () => {
    const row = { orderNo: 'SO-1', quantity: null, detail: { items: [] } };
    expect(resolveDescriptionItems([], row)).toEqual([
      { label: 'orderNo', value: 'SO-1', span: 1 },
      { label: 'quantity', value: null, span: 1 },
    ]);
  });

  it('normalizes span and falls back to an empty list without items or rows', () => {
    expect(resolveDescriptionItems([{ label: 'A', span: 0 }], undefined)).toEqual([
      { label: 'A', value: undefined, span: 1 },
    ]);
    expect(resolveDescriptionItems(undefined, undefined)).toEqual([]);
  });
});

describe('resolveListRows', () => {
  it('maps static items when not bound', () => {
    const rows = resolveListRows({
      bound: false,
      apiData: [{ title: 'API 行' }],
      items: [{ title: '任务一', description: '描述', extra: '已完成' }],
    });
    expect(rows).toEqual([{ title: '任务一', description: '描述', extra: '已完成' }]);
  });

  it('maps data rows through the configured fields when bound', () => {
    const rows = resolveListRows({
      bound: true,
      apiData: { list: [{ name: '任务一', remark: '描述', time: '10:00' }] },
      dataField: 'list',
      titleField: 'name',
      descriptionField: 'remark',
      extraField: 'time',
      items: [],
    });
    expect(rows).toEqual([{ title: '任务一', description: '描述', extra: '10:00' }]);
  });

  it('falls back to same-name keys when field names are empty', () => {
    const rows = resolveListRows({
      bound: true,
      apiData: [{ title: '任务一', description: '描述' }],
      items: [],
    });
    expect(rows).toEqual([{ title: '任务一', description: '描述', extra: undefined }]);
  });

  it('returns no rows when bound data is not an array', () => {
    expect(resolveListRows({ bound: true, apiData: { rows: 'text' }, dataField: 'rows', items: [] })).toEqual([]);
  });
});

describe('隐藏条目（排序面板的 visible=false）', () => {
  it('仅过滤静态配置的条目', () => {
    const items = [
      { label: 'A', value: 1 },
      { label: 'B', value: 2, visible: false },
      { label: 'C', value: 3 },
    ];
    expect(resolveDescriptionItems(items, null).map((item) => item.label)).toEqual(['A', 'C']);
  });

  it('接口返回的数据行不受 visible 字段影响（那是业务字段，不是显隐开关）', () => {
    const rows = resolveDescriptionItems([], { a: 1, visible: false });
    expect(rows.map((item) => item.label)).toContain('visible');
  });

  it('列表静态条目同样过滤', () => {
    const rows = resolveListRows({
      bound: false,
      apiData: null,
      items: [{ title: 'X' }, { title: 'Y', visible: false }],
    });
    expect(rows.map((row) => row.title)).toEqual(['X']);
  });

  it('全部隐藏时返回空数组，不报错', () => {
    expect(resolveDescriptionItems([{ label: 'A', visible: false }], null)).toEqual([]);
  });
});
