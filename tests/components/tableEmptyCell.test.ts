import { describe, expect, it } from 'vitest';
import {
  isEmptyCellValue,
  makeEmptyCellFormatter,
  needsEmptyCellFormatter,
  resolveEmptyCellText,
} from '../../packages/components/src/Scene/TablePro/emptyCell';

/**
 * TablePro「空单元格占位」：接口返回行里某列取值为空时显示什么。
 * 默认不显示（不挂 formatter），可配置成 `--` 之类。
 */
describe('resolveEmptyCellText', () => {
  it('正常文本原样保留', () => {
    expect(resolveEmptyCellText('--')).toBe('--');
    expect(resolveEmptyCellText('-')).toBe('-');
  });

  it('未配置 / 空串 / 全空白都算不显示', () => {
    expect(resolveEmptyCellText(undefined)).toBe('');
    expect(resolveEmptyCellText(null)).toBe('');
    expect(resolveEmptyCellText('')).toBe('');
    expect(resolveEmptyCellText('   ')).toBe('');
  });

  it('非字符串不生效（面板被手改成数字也不崩）', () => {
    expect(resolveEmptyCellText(0)).toBe('');
    expect(resolveEmptyCellText({})).toBe('');
  });
});

describe('isEmptyCellValue', () => {
  it('null / undefined / 空串算空', () => {
    expect(isEmptyCellValue(null)).toBe(true);
    expect(isEmptyCellValue(undefined)).toBe(true);
    expect(isEmptyCellValue('')).toBe(true);
  });

  it('0 / false 是有效值，不能被吃掉', () => {
    expect(isEmptyCellValue(0)).toBe(false);
    expect(isEmptyCellValue(false)).toBe(false);
    expect(isEmptyCellValue('0')).toBe(false);
  });

  it('空对象 / 空数组也不是「空」（有值是接口的事）', () => {
    expect(isEmptyCellValue({})).toBe(false);
    expect(isEmptyCellValue([])).toBe(false);
  });
});

describe('needsEmptyCellFormatter', () => {
  it('没配置占位符时不挂 formatter（默认行为不变）', () => {
    expect(needsEmptyCellFormatter({ field: 'a' }, '')).toBe(false);
  });

  it('有占位符时数据列都挂', () => {
    expect(needsEmptyCellFormatter({ field: 'a' }, '--')).toBe(true);
    expect(needsEmptyCellFormatter({ field: 'a', type: 'html' }, '--')).toBe(true);
  });

  it('功能列不挂：序号 / 勾选 / 单选 / 展开没有取值语义', () => {
    ['seq', 'checkbox', 'radio', 'expand'].forEach((type) => {
      expect(needsEmptyCellFormatter({ field: 'a', type }, '--'), type).toBe(false);
    });
  });

  it('没有 field 的列不挂', () => {
    expect(needsEmptyCellFormatter({}, '--')).toBe(false);
  });
});

describe('makeEmptyCellFormatter', () => {
  const formatter = makeEmptyCellFormatter('--');

  it('空值替换成占位符', () => {
    expect(formatter({ cellValue: null })).toBe('--');
    expect(formatter({ cellValue: '' })).toBe('--');
  });

  it('非空值原样返回，交给 vxe 自己格式化', () => {
    expect(formatter({ cellValue: 0 })).toBe(0);
    expect(formatter({ cellValue: '2024-11-24' })).toBe('2024-11-24');
    expect(formatter({ cellValue: false })).toBe(false);
  });
});
