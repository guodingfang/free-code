import { describe, expect, it } from 'vitest';
import type { ComItemType, ComponentEntryType } from '../../packages/types/src/index';
import {
  applyRuntimeSortPlacements,
  buildLayoutIndex,
  buildSortOutline,
  createRuntimeSortRules,
  deriveLayoutElementsMap,
  finalDropIndex,
  listKeyOf,
  moveLayoutNode,
  placementsFromLists,
  type RuntimeSortRules,
} from '../../packages/renderer/src/runtime-sort/layout';

const node = (id: string, type = 'Text', children: ComItemType[] = [], slots?: ComItemType[]): ComItemType => {
  const item: ComItemType = { id, type, name: id, elements: children };
  if (slots) item.slots = [{ name: 'header', elements: slots }];
  return item;
};

const rules: RuntimeSortRules = createRuntimeSortRules(
  {
    Card: { slots: [{ name: 'header', label: '头部' }] },
    Tabs: {},
  },
  { Flex: '弹性布局', Card: '卡片', Text: '文本', Tabs: '标签页', Tab: '标签页项' },
);

const options = { scope: 'flexible' as const, rules };
const siblingOptions = { scope: 'sibling' as const, rules };

/** 页面根 [a, b, flex[c, d]] */
const buildPage = () => [node('a'), node('b'), node('flex', 'Flex', [node('c'), node('d')])];

const ids = (elements: ComItemType[]): string[] => elements.map((element) => element.id);

describe('listKeyOf / placementsFromLists', () => {
  it('distinguishes root, default children and named slots', () => {
    expect(listKeyOf(null, null)).toBe('root');
    expect(listKeyOf('flex', null)).toBe('el:flex');
    expect(listKeyOf('card', 'header')).toBe('slot:card:header');
  });

  it('round-trips placements from a list map', () => {
    const placements = placementsFromLists(new Map([['root', ['b', 'a']]]));
    expect(placements).toEqual({
      b: { parentId: null, slot: null, index: 0 },
      a: { parentId: null, slot: null, index: 1 },
    });
  });
});

describe('applyRuntimeSortPlacements', () => {
  it('returns the original tree when there is no override', () => {
    const page = buildPage();
    expect(applyRuntimeSortPlacements(page, null, options)).toBe(page);
    expect(applyRuntimeSortPlacements(page, {}, options)).toBe(page);
  });

  it('reorders a single list', () => {
    const page = buildPage();
    const placements = placementsFromLists(new Map([['root', ['b', 'a', 'flex']]]));
    expect(ids(applyRuntimeSortPlacements(page, placements, options))).toEqual(['b', 'a', 'flex']);
  });

  it('moves a node across containers in flexible scope', () => {
    const page = buildPage();
    const moved = moveLayoutNode(page, 'a', { parentId: 'flex', slot: null, index: 1 }, options);
    expect(moved?.elements.find((element) => element.id === 'flex')?.elements.map((child) => child.id)).toEqual([
      'c',
      'a',
      'd',
    ]);
  });

  it('rejects cross-container moves in sibling scope', () => {
    const page = buildPage();
    expect(moveLayoutNode(page, 'a', { parentId: 'flex', slot: null, index: 0 }, siblingOptions)).toBeNull();
    // 同父级换序仍然允许
    expect(moveLayoutNode(page, 'c', { parentId: 'flex', slot: null, index: 1 }, siblingOptions)).not.toBeNull();
  });

  it('ignores placements for ids that no longer exist and keeps unknown new nodes', () => {
    const page = buildPage();
    const placements = placementsFromLists(new Map([['root', ['gone', 'b', 'a', 'flex']]]));
    expect(ids(applyRuntimeSortPlacements(page, placements, options))).toEqual(['b', 'a', 'flex']);
  });

  it('drops cross-parent placements written by a different scope', () => {
    const page = buildPage();
    const placements = { a: { parentId: 'flex', slot: null, index: 0 } };
    // 同层级模式下父级不同 → 回退到原始位置
    const applied = applyRuntimeSortPlacements(page, placements, siblingOptions);
    expect(ids(applied)).toEqual(['a', 'b', 'flex']);
  });

  it('refuses to move a container into its own descendant', () => {
    const page = buildPage();
    expect(moveLayoutNode(page, 'flex', { parentId: 'flex', slot: null, index: 0 }, options)).toBeNull();
  });

  it('rolls back cycles instead of dropping the whole tree', () => {
    const page = buildPage();
    // 互相指向对方：两份 placements 单独看都合法，合起来成环
    const placements = {
      a: { parentId: 'flex', slot: null, index: 0 },
      flex: { parentId: 'a', slot: null, index: 0 },
    };
    const applied = applyRuntimeSortPlacements(page, placements, options);
    const index = buildLayoutIndex(applied);
    expect(index.duplicateIds).toEqual([]);
    expect(index.nodes.size).toBe(5);
  });

  it('places a node into a declared named slot', () => {
    const page = [node('card', 'Card', [node('body')], [node('title')]), node('extra')];
    const moved = moveLayoutNode(page, 'extra', { parentId: 'card', slot: 'header', index: 1 }, options);
    const card = moved?.elements.find((element) => element.id === 'card');
    expect(card?.slots?.[0].elements.map((child) => child.id)).toEqual(['title', 'extra']);
    expect(card?.elements.map((child) => child.id)).toEqual(['body']);
  });

  it('rejects unknown slots and non-container parents', () => {
    const page = [node('text'), node('target')];
    expect(moveLayoutNode(page, 'text', { parentId: 'target', slot: null, index: 0 }, options)).toBeNull();
    const cardPage = [node('card', 'Card'), node('extra')];
    expect(moveLayoutNode(cardPage, 'extra', { parentId: 'card', slot: 'footer', index: 0 }, options)).toBeNull();
  });

  it('keeps Tabs and Tab together', () => {
    const page = [node('tabs', 'Tabs', [node('tab1', 'Tab')]), node('outside')];
    expect(moveLayoutNode(page, 'tab1', { parentId: null, slot: null, index: 0 }, options)).toBeNull();
    expect(moveLayoutNode(page, 'outside', { parentId: 'tabs', slot: null, index: 0 }, options)).toBeNull();

    // Tabs 内部换序仍然允许
    const twoTabs = [node('tabs', 'Tabs', [node('tab1', 'Tab'), node('tab2', 'Tab')])];
    expect(moveLayoutNode(twoTabs, 'tab1', { parentId: 'tabs', slot: null, index: 1 }, options)).not.toBeNull();
  });

  it('returns null for a no-op move', () => {
    const page = buildPage();
    expect(moveLayoutNode(page, 'a', { parentId: null, slot: null, index: 0 }, options)).toBeNull();
  });
});

describe('finalDropIndex', () => {
  it('compensates the removed source element when moving down inside one list', () => {
    expect(finalDropIndex('root', 0, 'root', 3)).toBe(2);
    expect(finalDropIndex('root', 2, 'root', 1)).toBe(1);
    expect(finalDropIndex('root', 0, 'el:flex', 0)).toBe(0);
  });
});

describe('buildSortOutline', () => {
  it('lists declared empty slots and flags sortable lists', () => {
    const page = [node('card', 'Card', [node('body')], [node('title')])];
    const outline = buildSortOutline(page, rules);
    const card = outline.items.card;
    expect(card.slots.map((slot) => slot.name)).toContain('header');
    expect(card.slots.find((slot) => slot.name === 'header')?.label).toBe('头部');
    expect(outline.hasSortableList).toBe(false);
    expect(buildSortOutline([node('a'), node('b')], rules).hasSortableList).toBe(true);
  });

  it('uses the type label when the element has no name', () => {
    const page = [{ id: 'x', type: 'Flex', name: '', elements: [] }];
    expect(buildSortOutline(page, rules).items.x.name).toBe('弹性布局');
  });
});

describe('deriveLayoutElementsMap', () => {
  // 这里只关心 id / parentId，组件其余字段与本次逻辑无关
  const entry = (id: string, type: string, parentId?: string) =>
    ({
      id,
      type,
      name: id,
      methods: [],
      api: {},
      config: {},
      props: {},
      style: {},
      ...(parentId ? { parentId } : {}),
    }) as unknown as ComponentEntryType;

  const entries = {
    a: entry('a', 'Text'),
    b: entry('b', 'Flex', 'a'),
  };

  it('returns the same map when no parent changed', () => {
    const page = [node('a', 'Text', [node('b')])];
    expect(deriveLayoutElementsMap(entries, page)).toBe(entries);
  });

  it('updates parentId for nodes that moved and clears it at the root', () => {
    const movedIn = deriveLayoutElementsMap(entries, [node('a'), node('flex', 'Flex', [node('b')])]);
    expect(movedIn.b.parentId).toBe('flex');
    expect(movedIn.a).toBe(entries.a);

    const movedOut = deriveLayoutElementsMap(entries, [node('a'), node('b')]);
    expect(movedOut.b.parentId).toBeUndefined();
    expect(movedOut.a).toBe(entries.a);
  });
});
