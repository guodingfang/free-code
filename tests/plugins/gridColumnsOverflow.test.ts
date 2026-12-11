import { describe, expect, it } from 'vitest';
import { useGridColumns } from '../../packages/plugins/src/vxe-grid/VxeGridWrap/composables/useGridColumns';

/**
 * 列上显式写 `showOverflow: false` 必须生效。
 *
 * 踩过的坑：这里无条件 `column.showOverflow = true`，覆盖掉列定义里的 false，
 * 于是「多行单元格」（如访问路径、操作列）永远只显示一行加省略号，改列配置也没用。
 */
describe('useGridColumns · showOverflow 默认值', () => {
  const build = (columns: any[]) => {
    const { dynamicColumns } = useGridColumns({ columns } as any, () => 400);
    return dynamicColumns.value as any[];
  };

  it('没写 showOverflow 时默认 true（保持既有表现）', () => {
    const [col] = build([{ field: 'name', title: '名称' }]);
    expect(col.showOverflow).toBe(true);
  });

  it('显式写 false 时不被覆盖（多行单元格才可能换行）', () => {
    const [col] = build([{ field: 'path', title: '访问路径', showOverflow: false }]);
    expect(col.showOverflow).toBe(false);
  });

  it('同一批列里各自独立', () => {
    const cols = build([
      { field: 'path', title: '访问路径', showOverflow: false },
      { field: 'name', title: '名称' },
    ]);
    expect(cols[0].showOverflow).toBe(false);
    expect(cols[1].showOverflow).toBe(true);
  });
});
