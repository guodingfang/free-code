import { describe, expect, it } from 'vitest';
import type { ComItemType } from '../../packages/types/src/index';
import {
  collectDescendantIds,
  findNodeById,
  insertAfter,
  removeNodeFromTree,
  swapSibling,
} from '../../packages/store/src/modules/editor/treeUtils';

const node = (id: string, children: ComItemType[] = [], slots?: ComItemType[][]): ComItemType => ({
  id,
  type: 'Div',
  name: id,
  elements: children,
  ...(slots ? { slots: slots.map((elements, index) => ({ name: `slot${index}`, elements })) } : {}),
});

const tree = () => [node('a', [node('a1'), node('a2', [node('a21')])]), node('b', [], [[node('b1')]])];

describe('findNodeById', () => {
  it('finds nodes in default children and in named slots', () => {
    expect(findNodeById(tree(), 'a21')?.id).toBe('a21');
    expect(findNodeById(tree(), 'b1')?.id).toBe('b1');
    expect(findNodeById(tree(), 'missing')).toBeNull();
  });
});

describe('removeNodeFromTree', () => {
  it('removes a nested node and prunes slots that become empty', () => {
    const result = removeNodeFromTree(tree(), 'b1');
    expect(findNodeById(result, 'b1')).toBeNull();
    expect(result[1].slots).toBeUndefined();
  });

  it('removes a subtree with all descendants', () => {
    const result = removeNodeFromTree(tree(), 'a2');
    expect(findNodeById(result, 'a2')).toBeNull();
    expect(findNodeById(result, 'a21')).toBeNull();
    expect(result[0].elements.map((item) => item.id)).toEqual(['a1']);
  });

  it('returns an equivalent tree when the id is absent', () => {
    const source = tree();
    expect(removeNodeFromTree(source, 'nope')).toEqual(source);
  });
});

describe('insertAfter', () => {
  it('inserts a sibling after the target and reports success', () => {
    const source = tree();
    expect(insertAfter(source, 'a1', node('new'))).toBe(true);
    expect(source[0].elements.map((item) => item.id)).toEqual(['a1', 'new', 'a2']);
  });

  it('inserts inside named slots', () => {
    const source = tree();
    expect(insertAfter(source, 'b1', node('new'))).toBe(true);
    expect(source[1].slots?.[0].elements.map((item) => item.id)).toEqual(['b1', 'new']);
  });

  it('reports failure for an unknown target', () => {
    expect(insertAfter(tree(), 'nope', node('new'))).toBe(false);
  });
});

describe('swapSibling', () => {
  it('moves a node up and down within its siblings', () => {
    const source = tree();
    expect(swapSibling(source, 'a2', -1)).toBe(true);
    expect(source[0].elements.map((item) => item.id)).toEqual(['a2', 'a1']);
    expect(swapSibling(source, 'a2', 1)).toBe(true);
    expect(source[0].elements.map((item) => item.id)).toEqual(['a1', 'a2']);
  });

  it('refuses to move past the edges', () => {
    const source = tree();
    expect(swapSibling(source, 'a', -1)).toBe(false);
    expect(swapSibling(source, 'a29', 1)).toBe(false);
  });
});

describe('collectDescendantIds', () => {
  it('collects the node, its default descendants and slot descendants', () => {
    expect(collectDescendantIds(tree(), 'a')).toEqual(['a', 'a1', 'a2', 'a21']);
    expect(collectDescendantIds(tree(), 'b')).toEqual(['b', 'b1']);
  });

  it('returns the id itself when the node is missing', () => {
    expect(collectDescendantIds(tree(), 'nope')).toEqual(['nope']);
  });
});
