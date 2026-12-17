import { describe, expect, it } from 'vitest';
import { flattenStructureRows } from '../../apps/admin/src/views/pages/detail/structureRows';

/**
 * 线上 schema 的结构树只保证「id + 子节点」，type / name 在 elementsMap 里。
 * 页面详情「页面结构」直接读树时这些列会整片空白（2026-12 实测 36 行里大部分为空）。
 */

const tree = [
  {
    id: 'PageContainer_root',
    elements: [
      {
        id: 'Tabs_a1',
        elements: [
          {
            id: 'TabPanelPage_b2',
            elements: [{ id: 'SearchForm_c3', elements: [{ id: 'Select_d4', elements: [] }] }],
            slots: [{ name: 'header', elements: [{ id: 'Input_e5', elements: [] }] }],
          },
        ],
      },
    ],
  },
] as any;

const elementsMap: any = {
  PageContainer_root: { id: 'PageContainer_root', type: 'PageContainer', name: '单页容器' },
  Tabs_a1: { id: 'Tabs_a1', type: 'Tabs', name: '标签页' },
  TabPanelPage_b2: { id: 'TabPanelPage_b2', type: 'TabPanelPage' },
  SearchForm_c3: { id: 'SearchForm_c3', type: 'SearchForm', name: '查询表单' },
  Select_d4: { id: 'Select_d4', type: 'Select' },
  Input_e5: { id: 'Input_e5', type: 'Input' },
};

describe('flattenStructureRows', () => {
  it('树只有 id 时从 elementsMap 补名称与类型', () => {
    const rows = flattenStructureRows(tree, elementsMap);
    expect(rows.map((row) => [row.depth, row.name, row.type])).toEqual([
      [0, '单页容器', 'PageContainer'],
      [1, '标签页', 'Tabs'],
      [2, 'TabPanelPage', 'TabPanelPage'],
      [3, '查询表单', 'SearchForm'],
      [4, 'Select', 'Select'],
      // 插槽子节点与默认子节点同级（都是 TabPanelPage 的第 3 层）
      [3, 'Input', 'Input'],
    ]);
  });

  it('没有名称时退回类型，不出现空单元格', () => {
    const rows = flattenStructureRows(tree, elementsMap);
    expect(rows.every((row) => row.name && row.type)).toBe(true);
  });

  it('两边都没有 type 时退回 id 前缀', () => {
    const rows = flattenStructureRows(
      [{ id: 'Cascade_zz', elements: [] }] as any,
      { Cascade_zz: { id: 'Cascade_zz' } } as any,
    );
    expect(rows[0]).toMatchObject({ name: 'Cascade', type: 'Cascade' });
  });

  it('子组件数含具名插槽里的子节点', () => {
    const rows = flattenStructureRows(tree, elementsMap);
    const host = rows.find((row) => row.id === 'TabPanelPage_b2');
    expect(host?.childCount).toBe(2);
  });

  it('树里的名称优先于 elementsMap（拖动改名后以树为准）', () => {
    const rows = flattenStructureRows([{ id: 'Select_d4', name: '持仓周期', elements: [] }] as any, elementsMap);
    expect(rows[0]).toMatchObject({ name: '持仓周期', type: 'Select' });
  });

  it('空树返回空数组', () => {
    expect(flattenStructureRows(undefined, undefined)).toEqual([]);
  });
});
