import { describe, expect, it } from 'vitest';

/**
 * SearchForm 折叠的判定口径：**按行**，不按字段个数。
 *
 * 收起态把表单限制成一行高度（`max-height` + `overflow: hidden`），
 * 从而 `scrollHeight` 仍是内容全高 —— 用它和单行高度比较就能判断「是否超出一行」。
 * 这组用例钉住判定公式本身（组件挂载依赖 @vue/test-utils，仓库未引入）。
 */
const FOLD_TOLERANCE = 8;

function overflowsOneRow(scrollHeight: number, rowHeight: number): boolean {
  return scrollHeight > rowHeight + FOLD_TOLERANCE;
}

describe('SearchForm 折叠判定', () => {
  it('单行不折叠', () => {
    expect(overflowsOneRow(32, 32)).toBe(false);
  });

  it('两行折叠（32 + 12 gap + 32 = 76）', () => {
    expect(overflowsOneRow(76, 32)).toBe(true);
  });

  it('略超出容差内不算（避免亚像素误差导致误判）', () => {
    expect(overflowsOneRow(36, 32)).toBe(false);
  });

  it('空表单不折叠', () => {
    expect(overflowsOneRow(0, 0)).toBe(false);
  });

  it('字段很高时（一行 60px）判据跟着变', () => {
    expect(overflowsOneRow(60, 60)).toBe(false);
    expect(overflowsOneRow(132, 60)).toBe(true);
  });
});
