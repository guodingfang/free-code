import { describe, expect, it } from 'vitest';
import {
  buildMatrixGroups,
  parseMatrixRows,
  resolveMatrixIcon,
  resolveRotateAngle,
  resolveScaleCellStyle,
  type MatrixRowDef,
} from '../../packages/components/src/Scene/MatrixPro/logic';

describe('MatrixPro 行定义解析', () => {
  it('解析 JSON 字符串并丢掉缺 field / 非对象的行', () => {
    const rows = parseMatrixRows(
      '[{"field":"tmp","label":"温度"},{"label":"缺字段"},null,{"field":"  "},{"field":"wtype","type":"icon"}]',
    );
    expect(rows.map((row) => row.field)).toEqual(['tmp', 'wtype']);
  });

  it('空串 / 非 JSON / 非数组都返回空数组，不抛错', () => {
    expect(parseMatrixRows('')).toEqual([]);
    expect(parseMatrixRows('not-json')).toEqual([]);
    expect(parseMatrixRows({ field: 'tmp' })).toEqual([]);
    expect(parseMatrixRows(undefined)).toEqual([]);
  });
});

describe('MatrixPro 表头分组', () => {
  it('连续相同的标签合并成一组', () => {
    expect(buildMatrixGroups(['12/17', '12/17', '12/18', '12/18', '12/18', '12/19'])).toEqual([
      { label: '12/17', count: 2 },
      { label: '12/18', count: 3 },
      { label: '12/19', count: 1 },
    ]);
  });

  it('空数组返回空分组', () => {
    expect(buildMatrixGroups([])).toEqual([]);
  });
});

describe('MatrixPro 区间配色', () => {
  const row: MatrixRowDef = {
    field: 'tmp',
    type: 'value',
    scale: [
      { value: [20, 25], color: '#E1A042', fontColor: '#303133' },
      { value: [10, 20], color: '#B7DA40', fontColor: '#303133' },
      { value: [-5, 0], color: '#4178BE', fontColor: '#E5EAF3' },
    ],
  };

  it('按下界闭合、上界开区间命中颜色与文字色', () => {
    expect(resolveScaleCellStyle(row, '20')).toEqual({ backgroundColor: '#E1A042', color: '#303133' });
    expect(resolveScaleCellStyle(row, 19.9)).toEqual({ backgroundColor: '#B7DA40', color: '#303133' });
    expect(resolveScaleCellStyle(row, '-1')).toEqual({ backgroundColor: '#4178BE', color: '#E5EAF3' });
  });

  it('区间边界外 / 非数值保留行级底色', () => {
    const withBase: MatrixRowDef = { ...row, backgroundColor: '#ffffff', color: '#111111' };
    expect(resolveScaleCellStyle(withBase, '25')).toEqual({ backgroundColor: '#ffffff', color: '#111111' });
    expect(resolveScaleCellStyle(withBase, 'abc')).toEqual({ backgroundColor: '#ffffff', color: '#111111' });
    expect(resolveScaleCellStyle(withBase, null)).toEqual({ backgroundColor: '#ffffff', color: '#111111' });
  });

  it('图标 / 旋转行不走区间配色', () => {
    const iconRow: MatrixRowDef = { ...row, type: 'icon' };
    expect(resolveScaleCellStyle(iconRow, '20')).toEqual({});
  });
});

describe('MatrixPro 图标单元格', () => {
  const iconRow: MatrixRowDef = {
    field: 'wtype',
    type: 'icon',
    icons: [
      { value: 'cloudy', icon: '/a.png', title: '多云', width: 25, height: 19 },
      { value: 'sunny', icon: '/b.png', title: '晴天' },
    ],
    fallback: { value: 99, icon: '/unknown.png', title: '未知', width: 26, height: 11 },
  };

  it('值和数字 / 字符串按同一值匹配，尺寸缺省 30', () => {
    expect(resolveMatrixIcon(iconRow, 'cloudy')).toEqual({ icon: '/a.png', title: '多云', width: 25, height: 19 });
    expect(resolveMatrixIcon(iconRow, 'sunny')).toEqual({ icon: '/b.png', title: '晴天', width: 30, height: 30 });
  });

  it('只有空值回落 fallback，未知值不出图', () => {
    expect(resolveMatrixIcon(iconRow, null)?.icon).toBe('/unknown.png');
    expect(resolveMatrixIcon(iconRow, undefined)?.title).toBe('未知');
    expect(resolveMatrixIcon(iconRow, 'other')).toBeNull();
  });

  it('没配 icon 时返回 null', () => {
    expect(resolveMatrixIcon({ field: 'wtype', icons: [{ value: 1, label: '' }] } as any, 1)).toBeNull();
  });
});

describe('MatrixPro 风向旋转', () => {
  it('角度 = 数值 + 偏移，非数值按 0 算', () => {
    const row: MatrixRowDef = { field: 'wd100', type: 'rotate', rotateOffset: 180 };
    expect(resolveRotateAngle(row, '261.100')).toBeCloseTo(441.1);
    expect(resolveRotateAngle(row, '')).toBe(180);
    expect(resolveRotateAngle({ field: 'wd100', type: 'rotate' }, '90')).toBe(90);
  });
});
