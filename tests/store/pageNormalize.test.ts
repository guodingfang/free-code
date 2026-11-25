import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { normalizePageData } from '../../packages/store/src/modules/pageNormalize';

let warnSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  warnSpy.mockRestore();
});

describe('collection normalization', () => {
  it('turns the legacy object-shaped collections into arrays', () => {
    const normalized = normalizePageData({
      events: { click: { name: 'click', value: 'a' } },
      variables: { v1: { name: 'v1', defaultValue: 1, type: 'number' } },
      dicts: {},
      apis: { list: { sourceType: 'dataSource', name: '列表' } },
    });
    expect(normalized.events).toEqual([{ name: 'click', value: 'a' }]);
    expect(normalized.variables).toHaveLength(1);
    expect(normalized.dicts).toEqual([]);
    expect(normalized.apis.list).toMatchObject({ id: 'list', sourceType: 'api' });
  });

  it('tolerates a completely empty payload', () => {
    expect(normalizePageData(undefined)).toEqual({
      events: [],
      variables: [],
      dicts: [],
      apis: {},
      elements: [],
      elementsMap: {},
      overlays: [],
    });
  });
});

describe('legacy tree shapes', () => {
  it('reads the legacy children key and rewrites parentId by traversal', () => {
    const normalized = normalizePageData({
      elements: [{ id: 'root', type: 'Div', children: [{ id: 'child', type: 'Text', children: [] }] }],
    });
    expect(normalized.elements[0]).toMatchObject({ id: 'root', parentId: undefined });
    expect(normalized.elements[0].elements[0]).toMatchObject({ id: 'child', parentId: 'root' });
  });

  it('resolves string child references against elementsMap', () => {
    const normalized = normalizePageData({
      elementsMap: { child: { id: 'child', type: 'Text', name: '文案' } },
      elements: [{ id: 'root', type: 'Div', children: ['child'] }],
    });
    expect(normalized.elements[0].elements[0]).toMatchObject({ id: 'child', type: 'Text', name: '文案' });
    expect(normalized.elementsMap.child).toMatchObject({ id: 'child', type: 'Text', parentId: 'root' });
  });

  it('resolves numeric ids from the map key and applies them to the tree', () => {
    const normalized = normalizePageData({
      elementsMap: { 7: { type: 'Text' } },
      elements: [{ id: 7, type: 'Text' }],
    });
    expect(normalized.elements[0].id).toBe('7');
    expect(normalized.elementsMap['7']).toMatchObject({ id: '7', type: 'Text' });
  });

  it('keeps slot children and drops empty slots', () => {
    const normalized = normalizePageData({
      elementsMap: { headerText: { id: 'headerText', type: 'Text' } },
      elements: [
        {
          id: 'card',
          type: 'Card',
          slots: [
            { name: 'header', children: ['headerText'] },
            { name: 'footer', elements: [] },
          ],
        },
      ],
    });
    expect(normalized.elements[0].slots).toEqual([
      { name: 'header', elements: [{ id: 'headerText', type: 'Text', name: 'Text', parentId: 'card', elements: [] }] },
    ]);
  });

  it('backfills inline node data into the map without overwriting stored entries', () => {
    const normalized = normalizePageData({
      elementsMap: { stored: { id: 'stored', type: 'Text', config: { props: { text: '落库' } } } },
      elements: [
        { id: 'stored', type: 'Text', config: { props: { text: '内联' } } },
        { id: 'inline', type: 'Text', config: { props: { text: '仅内联' } } },
      ],
    });
    expect(normalized.elementsMap.stored.config).toEqual({ props: { text: '落库' } });
    expect(normalized.elementsMap.inline.config).toEqual({ props: { text: '仅内联' } });
  });

  it('strips embedded structure from the flat map entries', () => {
    const normalized = normalizePageData({
      elements: [{ id: 'root', type: 'Div', children: [{ id: 'child', type: 'Text' }] }],
    });
    expect(normalized.elementsMap.root).not.toHaveProperty('children');
    expect(normalized.elementsMap.root).not.toHaveProperty('elements');
  });
});

describe('defensive handling', () => {
  it('skips duplicated nodes so a cycle cannot recurse forever', () => {
    const normalized = normalizePageData({
      elements: [
        {
          id: 'root',
          type: 'Div',
          children: [
            { id: 'root', type: 'Div' },
            { id: 'child', type: 'Text' },
          ],
        },
      ],
    });
    expect(normalized.elements[0].elements.map((node) => node.id)).toEqual(['child']);
    expect(warnSpy).toHaveBeenCalled();
  });

  it('skips nodes that are missing id / type and warns instead of throwing', () => {
    const normalized = normalizePageData({
      elements: [{ id: 'noType' }, { type: 'Text' }, { id: 'ok', type: 'Text' }],
      elementsMap: { noType: { id: 'noType' } },
    });
    expect(normalized.elements.map((node) => node.id)).toEqual(['ok']);
    expect(warnSpy).toHaveBeenCalled();
  });

  it('merges elements and children without duplicating the same id', () => {
    const normalized = normalizePageData({
      elements: [
        { id: 'root', type: 'Div', elements: [{ id: 'a', type: 'Text' }], children: [{ id: 'a', type: 'Text' }] },
      ],
    });
    expect(normalized.elements[0].elements.map((node) => node.id)).toEqual(['a']);
  });
});

describe('contract', () => {
  it('is idempotent', () => {
    const raw = {
      elementsMap: { text: { id: 'text', type: 'Text', config: { props: { text: 'x' } } } },
      elements: [{ id: 'root', type: 'Div', children: ['text'] }],
      variables: { v1: { name: 'v1', defaultValue: 1 } },
      dicts: [{ dictType: 'cycle' }],
    };
    const once = normalizePageData(raw);
    expect(normalizePageData(once)).toEqual(once);
  });

  it('does not mutate the incoming payload', () => {
    const raw = {
      elements: [{ id: 'root', type: 'Div', children: [{ id: 'child', type: 'Text' }] }],
      dicts: {},
    };
    const snapshot = JSON.parse(JSON.stringify(raw));
    normalizePageData(raw);
    expect(raw).toEqual(snapshot);
  });
});

describe('name 从树回填到 elementsMap', () => {
  it('map 里缺 name 时用树上的 name 补齐（Agent 生成的结构就是这样）', () => {
    const data = normalizePageData({
      // Agent 只把 name 写在树里，map 条目没有 name
      elements: [
        {
          id: 'el_pc',
          type: 'PageContainer',
          name: 'PageContainer',
          elements: [{ id: 'el_card', type: 'CardPro', name: '营收卡片', elements: [] }],
        },
      ],
      elementsMap: {
        el_pc: { id: 'el_pc', type: 'PageContainer' },
        el_card: { id: 'el_card', type: 'CardPro' },
      },
    });
    expect(data.elementsMap.el_card.name).toBe('营收卡片');
    expect(data.elementsMap.el_pc.name).toBe('PageContainer');
  });

  it('map 已有 name 时不覆盖（数据表是名称真值）', () => {
    const data = normalizePageData({
      elements: [{ id: 'a', type: 'Text', name: '树上的名字' }],
      elementsMap: { a: { id: 'a', type: 'Text', name: '表里的名字' } },
    });
    expect(data.elementsMap.a.name).toBe('表里的名字');
  });

  it('树和 map 都没有 name 时回落到 type，不留空（否则浮动条只剩图标）', () => {
    const data = normalizePageData({
      elements: [{ id: 'a', type: 'DataCard' }],
      elementsMap: { a: { id: 'a', type: 'DataCard' } },
    });
    expect(data.elementsMap.a.name).toBe('DataCard');
  });
});
