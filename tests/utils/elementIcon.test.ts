import { describe, expect, it } from 'vitest';
import {
  ELEMENT_ICON_PREFIX,
  elementIconName,
  elementIconValue,
  isElementIconValue,
} from '../../packages/utils/src/elementIcon';

describe('Element Plus 图标虚拟地址', () => {
  it('前缀与名称互转', () => {
    expect(elementIconValue('CaretTop')).toBe(`${ELEMENT_ICON_PREFIX}CaretTop`);
    expect(elementIconName('el-icon:CaretTop')).toBe('CaretTop');
    expect(elementIconName(' /api/materials/asset?key=abc')).toBe('');
  });

  it('识别虚拟图标地址而非图片地址', () => {
    expect(isElementIconValue('el-icon:ArrowDown')).toBe(true);
    expect(isElementIconValue(' /api/materials/asset?key=abc')).toBe(false);
    expect(isElementIconValue('')).toBe(false);
  });
});
