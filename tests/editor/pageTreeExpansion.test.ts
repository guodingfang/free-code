import { describe, expect, it } from 'vitest';
import { hasVisibleExpandedNode } from '../../apps/editor/src/views/editor/components/LeftPanel/components/PageTree/expansion';

const tree = [
  {
    id: 'root',
    elements: [{ id: 'a', elements: [{ id: 'a-1', elements: [{ id: 'a-1-1' }] }] }, { id: 'b' }],
  },
  { id: 'c', elements: [{ id: 'c-1' }] },
];

describe('hasVisibleExpandedNode', () => {
  it('顶层节点展开即为 true', () => {
    expect(hasVisibleExpandedNode(tree, ['root'])).toBe(true);
    expect(hasVisibleExpandedNode(tree, ['c'])).toBe(true);
  });

  it('祖先收起时，深层节点的展开不可见', () => {
    // a 在 root 里：root 没展开，a 的展开态看不见
    expect(hasVisibleExpandedNode(tree, ['a'])).toBe(false);
  });

  it('父节点收起后，子节点的残留 key 不算「已展开」', () => {
    // 收起 root 只把 root 移出清单，子节点 key 还在（用于保留状态）
    expect(hasVisibleExpandedNode(tree, ['a', 'a-1'])).toBe(false);
    // 同理：c 收起后 c-1 不可见
    expect(hasVisibleExpandedNode(tree, ['c-1'])).toBe(false);
  });

  it('祖先展开时子节点的展开仍可见', () => {
    expect(hasVisibleExpandedNode(tree, ['root', 'a'])).toBe(true);
    expect(hasVisibleExpandedNode(tree, ['root', 'a', 'a-1'])).toBe(true);
  });

  it('空清单与叶子节点 key 都是 false', () => {
    expect(hasVisibleExpandedNode(tree, [])).toBe(false);
    expect(hasVisibleExpandedNode(tree, ['b'])).toBe(false);
    expect(hasVisibleExpandedNode([], ['root'])).toBe(false);
  });

  it('接受 Set 与数组两种入参', () => {
    expect(hasVisibleExpandedNode(tree, new Set(['root']))).toBe(true);
    expect(hasVisibleExpandedNode(tree, new Set(['a']))).toBe(false);
  });
});
