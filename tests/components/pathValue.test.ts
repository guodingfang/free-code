import { describe, expect, it } from 'vitest';
import {
  formatValuePath,
  isValuePath,
  parseValuePath,
  readPathValue,
} from '../../packages/components/src/Scene/TablePro/pathValue';
import { projectColumns, resolveColumnCapabilities } from '../../packages/components/src/Scene/TablePro/tableActions';

/**
 * 动态表的列取值：`chargeMap["01_电量清分(小计)"][0]` 这类嵌套结构，
 * 键里带编号前缀、括号、中文，只能用数组路径表达。
 */
const row = {
  unitName: '晋控',
  chargeMap: {
    '01_电量清分(小计)': ['22943.083', '163.47', '3750528.600'],
    '0101_中长期交易': ['5579.527', '265.65', '1482189.600'],
  },
  list: [{ v: 1 }, { v: 2 }],
};

describe('readPathValue', () => {
  it('取中文 + 括号键的数组元素', () => {
    expect(readPathValue(row, ['chargeMap', '01_电量清分(小计)', 0])).toBe('22943.083');
    expect(readPathValue(row, ['chargeMap', '0101_中长期交易', 2])).toBe('1482189.600');
  });

  it('取数组下标', () => {
    expect(readPathValue(row, ['list', 1, 'v'])).toBe(2);
  });

  it('路径中间断掉返回 undefined，不抛错', () => {
    expect(readPathValue(row, ['chargeMap', '不存在', 0])).toBeUndefined();
    expect(readPathValue(row, ['nope', 0])).toBeUndefined();
    expect(readPathValue(null, ['a'])).toBeUndefined();
    expect(readPathValue(row, [])).toBeUndefined();
  });
});

describe('parseValuePath / formatValuePath', () => {
  it('JSON 数组（含特殊字符键）', () => {
    expect(parseValuePath('["chargeMap","01_电量清分(小计)",0]')).toEqual(['chargeMap', '01_电量清分(小计)', 0]);
  });

  it('点号分隔，纯数字段转下标', () => {
    expect(parseValuePath('list.1.v')).toEqual(['list', 1, 'v']);
  });

  it('非法输入返回空路径，不抛错', () => {
    expect(parseValuePath('')).toEqual([]);
    expect(parseValuePath('[]')).toEqual([]);
    expect(parseValuePath('{bad json')).toEqual([]);
  });

  it('带特殊字符的路径回显成 JSON，简单路径回显点号', () => {
    expect(formatValuePath(['list', 1, 'v'])).toBe('list.1.v');
    expect(formatValuePath(['chargeMap', '01_电量清分(小计)', 0])).toBe('["chargeMap","01_电量清分(小计)",0]');
    expect(formatValuePath([])).toBe('');
  });

  it('isValuePath 认数组、拒标量', () => {
    expect(isValuePath(['a', 1])).toBe(true);
    expect(isValuePath([])).toBe(false);
    expect(isValuePath('a.b')).toBe(false);
  });
});

describe('列能力：valuePath 落到 formatter', () => {
  it('普通列按路径取值', () => {
    const [col] = resolveColumnCapabilities<any>([
      { field: 'c0', title: '电量', valuePath: ['chargeMap', '01_电量清分(小计)', 0] },
    ]);
    expect(col.formatter({ row, cellValue: undefined })).toBe('22943.083');
  });

  it('取到空值返回空串（不显示 undefined）', () => {
    const [col] = resolveColumnCapabilities<any>([{ field: 'c1', valuePath: ['chargeMap', '不存在', 0] }]);
    expect(col.formatter({ row, cellValue: undefined })).toBe('');
  });

  it('枚举列先按路径取值再匹配文案', () => {
    const [col] = resolveColumnCapabilities<any>([
      {
        field: 'c2',
        valuePath: ['list', 0, 'v'],
        renderKind: 'enum',
        enumOptions: [{ value: 1, label: '正常' }],
      },
    ]);
    expect(col.formatter({ row, cellValue: undefined })).toContain('正常');
  });

  it('没有 valuePath 的列行为不变（用 vxe 给的 cellValue）', () => {
    const [col] = resolveColumnCapabilities<any>([{ field: 'unitName', title: '单元' }]);
    expect(col.formatter).toBeUndefined();
  });

  it('projectColumns 保留 valuePath', () => {
    // 白名单漏带会让整列空白，这条钉住它
    const out: any[] = projectColumns({ columns: [{ field: 'c0', valuePath: ['chargeMap', '0101_中长期交易', 1] }] });
    expect(out[0].valuePath).toEqual(['chargeMap', '0101_中长期交易', 1]);
  });
});

describe('valuePath 与空单元格占位共存', () => {
  it('path 优先取值，占位 formatter 包在内层（不能整列显示占位符）', () => {
    const out = projectColumns({
      columns: [{ field: 'c0', valuePath: ['chargeMap', '0101_中长期交易', 0] }],
      emptyCellPlaceholder: '--',
    });
    const value = out[0].formatter({ row, cellValue: undefined });
    expect(value).toBe('5579.527'); // 取到真实值，而不是占位符
  });

  it('取不到值时仍回落占位符', () => {
    const out = projectColumns({
      columns: [{ field: 'c9', valuePath: ['chargeMap', '不存在', 0] }],
      emptyCellPlaceholder: '--',
    });
    expect(out[0].formatter({ row, cellValue: undefined })).toBe('--');
  });
});

describe('脚本生成的列带 formatter', () => {
  it('projectColumns 转发列自带的 formatter（否则脚本写的取值函数失效）', () => {
    const formatter = ({ row }: any) => row?.custom ?? '';
    const out = projectColumns({ columns: [{ field: 'c0', formatter }] });
    expect(out[0].formatter).toBe(formatter);
  });

  it('列 formatter 优先于空单元格占位', () => {
    const out: any[] = projectColumns({
      columns: [{ field: 'c0', formatter: () => 'real' }],
      emptyCellPlaceholder: '--',
    });
    expect(out[0].formatter({ row: {}, cellValue: undefined })).toBe('real');
  });
});
