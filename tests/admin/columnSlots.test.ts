import { describe, expect, it } from 'vitest';
import { useColumnSlots } from '../../packages/plugins/src/vxe-grid/TableGrid/composables/useColumnSlots';

const render = (label: string) => () => label;

const buildSlots = (names: string[]) => Object.fromEntries(names.map((name) => [name, render(name)])) as any;

describe('useColumnSlots', () => {
  it('按列声明的插槽名转发（声明名与 field 不同时也要转发）', () => {
    const columns = () => [{ field: 'definitionSnippet', slots: { default: 'evidence' } }] as any;
    const { columnSlots } = useColumnSlots(columns, buildSlots(['evidence']));
    expect(Object.keys(columnSlots.value)).toEqual(['evidence']);
    expect(columnSlots.value.evidence({ row: { id: 1 } })).toBe('evidence');
  });

  it('没有声明插槽名时退回按 field 转发', () => {
    const columns = () => [{ field: 'moduleIds' }] as any;
    const { columnSlots } = useColumnSlots(columns, buildSlots(['moduleIds']));
    expect(Object.keys(columnSlots.value)).toEqual(['moduleIds']);
  });

  it('声明名与 field 相同时只注册一次，子列也要覆盖', () => {
    const columns = () =>
      [
        { field: 'label', slots: { default: 'label' } },
        { title: '组', children: [{ field: 'code', slots: { default: 'codeCell' } }] },
      ] as any;
    const { flatColumns, columnSlots } = useColumnSlots(columns, buildSlots(['label', 'codeCell']));
    expect(flatColumns.value.map((column: any) => column.field)).toEqual(['label', 'code']);
    expect(Object.keys(columnSlots.value).sort()).toEqual(['codeCell', 'label']);
  });

  it('父组件没提供对应插槽时跳过，不生成空转发', () => {
    const columns = () => [{ field: 'detail', slots: { default: 'detailCell' } }] as any;
    const { columnSlots } = useColumnSlots(columns, buildSlots([]));
    expect(columnSlots.value).toEqual({});
  });
});
