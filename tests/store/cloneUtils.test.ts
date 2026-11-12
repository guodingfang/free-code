import { describe, expect, it } from 'vitest';
import type { ComItemType, ComponentEntryType, ComponentType } from '../../packages/types/src/index';
import {
  cloneElementTree,
  normalizeElementsMap,
  toEntry,
  toLightTree,
  writeEntryTree,
} from '../../packages/store/src/modules/editor/cloneUtils';

const component = (id: string, overrides: Partial<ComponentType> & { targetSlot?: string } = {}): ComponentType => ({
  id,
  type: 'Div',
  name: id,
  config: { props: { style: {} }, style: {}, scopeCss: '', scopeStyle: {}, events: [], api: {}, source: '' } as any,
  api: {},
  methods: [],
  elements: [],
  ...overrides,
});

const treeNode = (id: string, children: ComItemType[] = []): ComItemType => ({
  id,
  type: 'Div',
  name: id,
  elements: children,
});

describe('toEntry / toLightTree', () => {
  it('drops children and slot structure from the flat entry', () => {
    const source = component('a', {
      targetSlot: 'header',
      elements: [component('a1')],
      slots: [{ name: 'header', elements: [component('h1')] }],
      children: [{ id: 'a2' }],
    } as any);
    const entry = toEntry(source);
    expect(entry).toMatchObject({ id: 'a', type: 'Div' });
    expect((entry as any).elements).toBeUndefined();
    expect((entry as any).slots).toBeUndefined();
    expect((entry as any).children).toBeUndefined();
    expect((entry as any).targetSlot).toBeUndefined();
  });

  it('keeps structure but only lightweight fields in the tree node', () => {
    const source = component('a', {
      elements: [component('a1')],
      slots: [{ name: 'header', elements: [component('h1')] }],
    });
    expect(toLightTree(source)).toEqual({
      id: 'a',
      type: 'Div',
      name: 'a',
      parentId: undefined,
      elements: [{ id: 'a1', type: 'Div', name: 'a1', parentId: undefined, elements: [] }],
      slots: [{ name: 'header', elements: [{ id: 'h1', type: 'Div', name: 'h1', parentId: undefined, elements: [] }] }],
    });
  });
});

describe('writeEntryTree', () => {
  it('registers every component in default children and slots', () => {
    const map: Record<string, ComponentEntryType> = {};
    writeEntryTree(
      component('a', {
        elements: [component('a1')],
        slots: [{ name: 'header', elements: [component('h1')] }],
      }),
      map,
    );
    expect(Object.keys(map).sort()).toEqual(['a', 'a1', 'h1']);
    expect((map.a as any).elements).toBeUndefined();
  });
});

describe('normalizeElementsMap', () => {
  it('strips embedded structure and process fields from legacy entries', () => {
    const normalized = normalizeElementsMap({
      a: {
        id: 'a',
        type: 'Div',
        elements: [{ id: 'a1' }],
        children: [{ id: 'a2' }],
        slots: [{ name: 'x', elements: [] }],
        targetSlot: 'y',
      },
      broken: { type: 'Div' },
    } as any);
    expect(Object.keys(normalized)).toEqual(['a']);
    expect(normalized.a).toEqual({ id: 'a', type: 'Div' });
  });
});

describe('cloneElementTree', () => {
  const buildSource = () => {
    const map: Record<string, ComponentEntryType> = {};
    const root = component('root', {
      type: 'Card',
      name: 'card',
      elements: [component('child', { name: 'child', elements: [component('grand')] })],
      slots: [{ name: 'header', elements: [component('slotChild', { name: 'slotChild' })] }],
    });
    writeEntryTree(root, map);
    return { map, tree: toLightTree(root) };
  };

  it('remaps every id, including slot descendants, and renames on copy', () => {
    const { map, tree } = buildSource();
    const { tree: clonedTree, component: clonedComponent } = cloneElementTree(tree, map);

    const ids = new Set<string>();
    const walk = (node: ComItemType) => {
      ids.add(node.id);
      node.elements?.forEach(walk);
      node.slots?.forEach((slot) => slot.elements.forEach(walk));
    };
    walk(clonedTree);

    expect(ids.size).toBe(4);
    expect(ids.has('root')).toBe(false);
    expect(clonedComponent.name).toBe('card_copy');
    expect(clonedComponent.parentId).toBeUndefined();
    expect(clonedComponent.elements?.[0].parentId).toBe(clonedComponent.id);
  });

  it('keeps names untouched when renameForCopy is false', () => {
    const { map, tree } = buildSource();
    const { component: cloned } = cloneElementTree(tree, map, { renameForCopy: false });
    expect(cloned.name).toBe('card');
  });

  it('suffixes Tabs active key only when it points at a copied Tab', () => {
    const map: Record<string, ComponentEntryType> = {};
    const tabs = component('tabs', {
      type: 'Tabs',
      name: 'tabs',
      config: { props: { defaultActiveKey: 'tab1', style: {} } } as any,
      elements: [
        component('tab1', { type: 'Tab', name: 'tab1', config: { props: { label: 'L1', name: 'tab1' } } as any }),
      ],
    });
    writeEntryTree(tabs, map);

    const { component: cloned } = cloneElementTree(toLightTree(tabs), map);
    expect(cloned.config.props.defaultActiveKey).toBe('tab1_copy');
    expect(cloned.elements?.[0].config.props).toMatchObject({ label: 'L1_copy', name: 'tab1_copy' });
  });

  it('produces a structure-only stub for nodes missing from the map', () => {
    const { component: cloned } = cloneElementTree(treeNode('ghost', [treeNode('ghostChild')]), {});
    expect(cloned.id).not.toBe('ghost');
    expect(cloned.elements?.[0].parentId).toBe(cloned.id);
  });
});
