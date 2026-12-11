import { describe, expect, it } from 'vitest';
import {
  appendChildColumn,
  columnLabel,
  hasColumnAt,
  insertColumnAt,
  removeColumnAt,
  reorderColumnAt,
  updateColumnAt,
} from '../../packages/components/src/Scene/TablePro/columnTree';

/**
 * 多级表头的列树操作。全部按索引路径（`[0,2]`）定位——
 * 扁平下标在父子混排时会错位，这是这套 API 存在的理由。
 */
const tree = () => [
  { field: 'unitName', title: '交易单元' },
  {
    title: '电量',
    children: [
      { field: 'volume', title: '持仓电量' },
      { field: 'actual', title: '实际发电量' },
    ],
  },
  { field: 'price', title: '价格' },
];

describe('updateColumnAt', () => {
  it('改顶层列', () => {
    const next = updateColumnAt(tree(), [0], { title: '单元' });
    expect(next[0].title).toBe('单元');
    expect(next[1].title).toBe('电量');
  });

  it('改子列（按路径，不会误改到同名的顶层列）', () => {
    const next: any = updateColumnAt(tree(), [1, 1], { title: '实际' });
    expect(next[1].children[1].title).toBe('实际');
    expect(next[1].children[0].title).toBe('持仓电量');
  });

  it('多键一次改（列类型要同时写 type 与 renderKind）', () => {
    const next: any = updateColumnAt(tree(), [0], { type: 'seq', renderKind: '' });
    expect(next[0].type).toBe('seq');
  });

  it('不改入参', () => {
    const source = tree();
    updateColumnAt(source, [1, 0], { title: 'x' });
    expect((source[1] as any).children[0].title).toBe('持仓电量');
  });

  it('路径不存在时原样返回', () => {
    const source = tree();
    expect(updateColumnAt(source, [9], { title: 'x' })).toEqual(source);
    expect(updateColumnAt(source, [0, 1], { title: 'x' })).toEqual(source);
  });
});

describe('removeColumnAt', () => {
  it('删子列，父列留下', () => {
    const next: any = removeColumnAt(tree(), [1, 0]);
    expect(next[1].children).toHaveLength(1);
    expect(next[1].children[0].field).toBe('actual');
  });

  it('删顶层列', () => {
    const next = removeColumnAt(tree(), [2]);
    expect(next).toHaveLength(2);
  });

  it('删除分组列时子树一起没', () => {
    const next = removeColumnAt(tree(), [1]);
    expect(next).toHaveLength(2);
    expect(next.some((c: any) => c.title === '电量')).toBe(false);
  });
});

describe('appendChildColumn', () => {
  it('给已有分组列追加子列', () => {
    const next: any = appendChildColumn(tree(), [1], { field: 'plan', title: '计划电量' });
    expect(next[1].children).toHaveLength(3);
    expect(next[1].children[2].field).toBe('plan');
  });

  it('普通列也能变成分组列（顺手建 children）', () => {
    const next: any = appendChildColumn(tree(), [0], { field: 'x', title: 'X' });
    expect(Array.isArray(next[0].children)).toBe(true);
    expect(next[0].children).toHaveLength(1);
  });

  it('多级：给子列再加子列', () => {
    const next: any = appendChildColumn(tree(), [1, 1], { field: 'deep', title: '深' });
    expect(next[1].children[1].children[0].field).toBe('deep');
  });
});

describe('insertColumnAt', () => {
  it('在指定位置插入，不打乱其它列', () => {
    const next = insertColumnAt(tree(), [1], { field: 'mid', title: '中' } as any);
    expect(next.map((c: any) => c.title)).toEqual(['交易单元', '中', '电量', '价格']);
  });

  it('空路径 = 追加到末尾', () => {
    expect(insertColumnAt(tree(), [], { field: 'z', title: 'Z' } as any)).toHaveLength(4);
  });
});

describe('reorderColumnAt', () => {
  it('顶层同层重排', () => {
    const next = reorderColumnAt(tree(), [0], 0, 2);
    expect(next.map((c: any) => c.title)).toEqual(['电量', '价格', '交易单元']);
  });

  it('子列同层重排', () => {
    const next: any = reorderColumnAt(tree(), [1, 0], 0, 1);
    expect(next[1].children.map((c: any) => c.field)).toEqual(['actual', 'volume']);
  });

  it('越界索引不改动', () => {
    const source = tree();
    expect(reorderColumnAt(source, [0], 0, 99)).toEqual(source);
    expect(reorderColumnAt(source, [0], 99, 0)).toEqual(source);
  });
});

describe('hasColumnAt / columnLabel', () => {
  it('路径存在性', () => {
    expect(hasColumnAt(tree(), [1, 1])).toBe(true);
    expect(hasColumnAt(tree(), [1, 5])).toBe(false);
    expect(hasColumnAt(tree(), [0, 0])).toBe(false);
  });

  it('分组列没有 field 时用标题当展示名', () => {
    expect(columnLabel({ title: '电量', children: [] })).toBe('电量');
    expect(columnLabel({ field: 'price' })).toBe('price');
    expect(columnLabel({})).toBe('(未命名)');
  });
});
