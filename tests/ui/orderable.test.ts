import { describe, expect, it } from 'vitest';
import {
  applyListView,
  findOrderableList,
  gridSections,
  isListOrderable,
  listKeysOf,
  listRows,
  ORDERABLE_LISTS,
  orderableListsOf,
  reorderList,
  safeList,
} from '../../packages/ui/src/CanvasTool/orderable';

/**
 * 组件内部有序列表的统一描述：任何带顺序语义的 config.props 数组都应能进排序面板，
 * 不再只有图表系列 / 表格列。
 */

describe('注册表', () => {
  it('覆盖有内部顺序的组件', () => {
    expect(Object.keys(ORDERABLE_LISTS).sort()).toEqual(
      ['DataCard', 'Descriptions', 'List', 'Steps', 'TablePro'].sort(),
    );
  });

  it('每个定义都字段齐备、key 在同类型内唯一', () => {
    Object.entries(ORDERABLE_LISTS).forEach(([type, defs]) => {
      const keys = defs.map((def) => def.key);
      expect(new Set(keys).size, `${type} 的 key 重复`).toBe(keys.length);
      defs.forEach((def) => {
        expect(def.prop, `${type}.${def.key} 缺 prop`).toBeTruthy();
        expect(def.label, `${type}.${def.key} 缺 label`).toBeTruthy();
        expect(typeof def.name).toBe('function');
      });
    });
  });

  it('orderableListsOf：项数不够时不给入口、未知类型返回空', () => {
    expect(orderableListsOf('DataCard', { dataList: [{ label: 'a' }] })).toEqual([]);
    expect(orderableListsOf('DataCard', { dataList: [{ label: 'a' }, { label: 'b' }] })).toHaveLength(1);
    expect(orderableListsOf('NotExist', {})).toEqual([]);
    expect(orderableListsOf(undefined, {})).toEqual([]);
    expect(orderableListsOf('DataCard', null)).toEqual([]);
  });

  it('findOrderableList 按 key 取，不存在的返回 undefined', () => {
    expect(findOrderableList('TablePro', 'table')?.prop).toBe('columns');
    expect(findOrderableList('TablePro', 'nope')).toBeUndefined();
  });
});

describe('listRows', () => {
  const def = findOrderableList('DataCard', 'dataCardItems')!;
  const props = {
    dataList: [
      { label: '持仓加权均价（元/MWh）', value: 'a' },
      { label: '持仓总电量（MWh）', value: 'b' },
      { label: '电费差（元）', value: 'c' },
    ],
  };

  it('按原序建立行，名称取 label', () => {
    const rows = listRows(def, props);
    expect(rows.map((row) => row.name)).toEqual(['持仓加权均价（元/MWh）', '持仓总电量（MWh）', '电费差（元）']);
    expect(rows.map((row) => row.index)).toEqual([0, 1, 2]);
    expect(rows.every((row) => row.visible)).toBe(true);
  });

  it('名称为空时给序号兜底，不出现空行', () => {
    const rows = listRows(def, { dataList: [{ value: 'x' }, { label: '  ' }] });
    expect(rows.map((row) => row.name)).toEqual(['数据项 1', '数据项 2']);
  });

  it('访客覆盖 order 生效，未列出的补末尾', () => {
    const rows = listRows(def, props, { order: [2, 0] });
    expect(rows.map((row) => row.index)).toEqual([2, 0, 1]);
  });

  it('访客覆盖 hidden 生效', () => {
    const rows = listRows(def, props, { hidden: [1] });
    expect(rows.map((row) => row.visible)).toEqual([true, false, true]);
  });

  it('静态 visible === false 也算隐藏（与访客覆盖叠加）', () => {
    const rows = listRows(def, { dataList: [{ label: 'a' }, { label: 'b', visible: false }] });
    expect(rows.map((row) => row.visible)).toEqual([true, false]);
    expect(rows[1].explicitVisible).toBe(true);
  });

  it('标量垃圾项被过滤，不产生空行', () => {
    expect(listRows(def, { dataList: [null, 1, 'x', { label: 'ok' }] })).toHaveLength(1);
    expect(safeList('nope')).toEqual([]);
  });

  it('越界 / 重复的下标覆盖被忽略', () => {
    const rows = listRows(def, props, { order: [99, 1, 1, -1] });
    expect(rows.map((row) => row.index)).toEqual([1, 0, 2]);
  });
});

describe('表格列（含固定与静态显隐）', () => {
  const def = findOrderableList('TablePro', 'table')!;
  const props = {
    columns: [
      { title: '日期', field: 'date', type: 'date' },
      { title: '电量', field: 'volume', type: 'number', visible: false },
      { title: '电价', field: 'price', fixed: 'right' },
    ],
  };

  it('字段/类型/固定各自取到', () => {
    const rows = listRows(def, props);
    expect(rows.map((row) => row.field)).toEqual(['date', 'volume', 'price']);
    expect(rows.map((row) => row.typeLabel)).toEqual(['date', 'number', '']);
    expect(rows.map((row) => row.fixed)).toEqual(['', '', 'right']);
  });

  it('title 缺失时回落 field，再回落序号', () => {
    const rows = listRows(def, { columns: [{ field: 'a' }, {}, { title: 'T' }] });
    expect(rows.map((row) => row.name)).toEqual(['a', '列 2', 'T']);
  });
});

describe('reorderList', () => {
  const items = ['a', 'b', 'c'];

  it('按覆盖重排，返回新数组', () => {
    const next = reorderList(items, [2, 0, 1]);
    expect(next).toEqual(['c', 'a', 'b']);
    expect(items).toEqual(['a', 'b', 'c']);
  });

  it('无覆盖时原样返回', () => {
    expect(reorderList(items, undefined)).toBe(items);
    expect(reorderList(items, [])).toBe(items);
  });

  it('越界下标忽略，剩余补末尾', () => {
    expect(reorderList(items, [1, 9, -1])).toEqual(['b', 'a', 'c']);
  });
});

describe('listKeysOf（下标 → 稳定键）', () => {
  const def = findOrderableList('DataCard', 'dataCardItems')!;

  it('同 label 重复时加 #n，保证键唯一', () => {
    const keys = listKeysOf(def, { dataList: [{ label: 'A' }, { label: 'A' }, { label: 'B' }] });
    expect(keys).toEqual(['A', 'A#1', 'B']);
  });

  it('表格列优先用 field 做键', () => {
    const tableDef = findOrderableList('TablePro', 'table')!;
    expect(listKeysOf(tableDef, { columns: [{ field: 'date' }, { field: 'date' }] })).toEqual(['date', 'date#1']);
  });
});

describe('gridSections', () => {
  it('每个图表一节，行取系列名与类型', () => {
    const sections = gridSections({
      grids: [
        { title: '持仓量价分析', series: [{ name: '均价', field: 'cap', type: 'line' }] },
        { series: [{ name: '偏差', field: 'dev', type: 'bar', visible: false }] },
      ],
    });
    expect(sections).toHaveLength(2);
    expect(sections[0].title).toBe('持仓量价分析');
    expect(sections[1].title).toBe('图表 2');
    expect(sections[0].rows[0]).toMatchObject({ name: '均价', field: 'cap', typeLabel: 'line', visible: true });
    expect(sections[1].rows[0].visible).toBe(false);
  });

  it('空 grids 返回空数组', () => {
    expect(gridSections({})).toEqual([]);
    expect(gridSections(null)).toEqual([]);
  });
});

describe('isListOrderable', () => {
  it('minItems 缺省为 2', () => {
    const def = findOrderableList('Descriptions', 'descriptionsItems')!;
    expect(isListOrderable(def, { items: [{ label: 'a' }] })).toBe(false);
    expect(isListOrderable(def, { items: [{ label: 'a' }, { label: 'b' }] })).toBe(true);
  });
});

describe('applyListView（渲染期按键应用）', () => {
  const items = [{ label: 'a' }, { label: 'b' }, { label: 'c' }];
  const keys = ['a', 'b', 'c'];

  it('无覆盖时原样返回', () => {
    expect(applyListView(items, undefined, keys)).toBe(items);
  });

  it('按键重排，未列出的补末尾', () => {
    expect(applyListView(items, { order: ['c', 'a'] }, keys).map((item) => item.label)).toEqual(['c', 'a', 'b']);
  });

  it('隐藏按键过滤，且不影响其余顺序', () => {
    expect(applyListView(items, { hidden: ['b'] }, keys).map((item) => item.label)).toEqual(['a', 'c']);
    expect(applyListView(items, { order: ['c', 'b', 'a'], hidden: ['b'] }, keys).map((item) => item.label)).toEqual([
      'c',
      'a',
    ]);
  });

  it('键不存在时忽略，不产生空洞', () => {
    expect(applyListView(items, { order: ['zzz', 'b'] }, keys).map((item) => item.label)).toEqual(['b', 'a', 'c']);
  });

  it('返回新数组，不改原列表', () => {
    applyListView(items, { order: ['c'] }, keys);
    expect(items.map((item) => item.label)).toEqual(['a', 'b', 'c']);
  });
});

describe('标签长度兜底', () => {
  it('超长类型名被截断，不会把标签撑宽', () => {
    const def = findOrderableList('TablePro', 'table')!;
    const rows = listRows(def, { columns: [{ title: 'c', type: 'a-very-long-custom-type-name' }] });
    expect(rows[0].typeLabel.length).toBeLessThanOrEqual(12);
  });

  it('数据项不再把「值」塞进类型标签（那是表达式，对排序无意义）', () => {
    const def = findOrderableList('DataCard', 'dataCardItems')!;
    const rows = listRows(def, { dataList: [{ label: 'a', value: '{{ vars.overviewData.total }}' }] });
    expect(rows[0].typeLabel).toBe('');
  });
});

describe('listRows 的固定覆盖（TablePro 走注册表这条路）', () => {
  const def = findOrderableList('TablePro', 'table')!;
  const props = {
    columns: [
      { title: 'A', field: 'a', fixed: 'left' },
      { title: 'B', field: 'b' },
      { title: 'C', field: 'c' },
    ],
  };

  it('覆盖优先于列自带值', () => {
    const rows = listRows(def, props, { fixed: { '1': 'left' } });
    expect(rows.map((row) => row.fixed)).toEqual(['left', 'left', '']);
  });

  it('覆盖为空串 = 显式取消固定（不能回落列自带 left，否则取消不掉）', () => {
    const rows = listRows(def, props, { fixed: { '0': '' } });
    expect(rows[0].fixed).toBe('');
  });

  it('与 order 同存时仍按原始下标对应', () => {
    const rows = listRows(def, props, { order: [2, 0, 1], fixed: { '2': 'right' } });
    expect(rows.map((row) => row.index)).toEqual([2, 0, 1]);
    expect(rows.map((row) => row.fixed)).toEqual(['right', 'left', '']);
  });

  it('不支持固定的列表忽略 fixed 覆盖', () => {
    const cardDef = findOrderableList('DataCard', 'dataCardItems')!;
    const rows = listRows(cardDef, { dataList: [{ label: 'x' }, { label: 'y' }] }, { fixed: { '0': 'left' } });
    expect(rows.map((row) => row.fixed)).toEqual(['', '']);
  });
});

describe('隐藏能力声明', () => {
  it('四个静态列表 + 表格列都声明了 toggleHidden（面板才给圆点）', () => {
    const keys = Object.entries(ORDERABLE_LISTS).flatMap(([, defs]) =>
      defs.filter((def) => def.toggleHidden).map((def) => def.key),
    );
    expect(keys.sort()).toEqual(['dataCardItems', 'descriptionsItems', 'listItems', 'stepsItems', 'table'].sort());
  });

  it('静态 visible=false 在行上体现为未显示', () => {
    const def = findOrderableList('DataCard', 'dataCardItems')!;
    const rows = listRows(def, { dataList: [{ label: 'A' }, { label: 'B', visible: false }] });
    expect(rows.map((row) => row.visible)).toEqual([true, false]);
  });
});
