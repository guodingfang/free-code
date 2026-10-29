import { describe, expect, it } from 'vitest';
import type { ComItemType, ComponentEntryType, SlotElements } from '../../packages/types/src/index';
import { applyScopedPageSchema } from '../../apps/editor/src/ai/applyScope';

function node(id: string, type = 'Div', children: ComItemType[] = [], parentId?: string): ComItemType {
  return { id, type, name: type, elements: children, ...(parentId ? { parentId } : {}) };
}

function slot(name: string, elements: ComItemType[]): SlotElements {
  return { name, elements };
}

function entry(id: string, type = 'Div', name = type): ComponentEntryType {
  return { id, type, name } as unknown as ComponentEntryType;
}

function mapOf(...entries: ComponentEntryType[]): Record<string, ComponentEntryType> {
  return Object.fromEntries(entries.map((item) => [item.id, item]));
}

describe('applyScopedPageSchema', () => {
  it('replaces only the selected subtree and leaves siblings untouched', () => {
    const current = [
      node('root', 'Page', [
        node('card', 'Card', [node('title', 'Title'), node('panel', 'Div', [node('oldChild')], 'card')]),
        node('footer', 'Text'),
      ]),
    ];
    const incoming = [
      node('root', 'Page', [
        node('card', 'Card', [node('title', 'Text'), node('panel', 'Div', [node('newChild', 'Text')])]),
        node('footer', 'Text'),
      ]),
    ];
    const currentMap = mapOf(entry('root'), entry('card'), entry('title', 'Title'), entry('panel'), entry('oldChild'));
    const incomingMap = mapOf(
      entry('root'),
      entry('card'),
      entry('title', 'Text'),
      entry('panel'),
      entry('newChild', 'Text'),
    );

    const result = applyScopedPageSchema({
      currentElements: current,
      currentElementsMap: currentMap,
      incomingElements: incoming,
      incomingElementsMap: incomingMap,
      rootId: 'panel',
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const nextCard = result.elements[0].elements[0];
    expect(nextCard.elements[0]).toBe(current[0].elements[0].elements[0]);
    expect(nextCard.elements[1].elements.map((item) => item.id)).toEqual(['newChild']);
    expect(result.elements[0].elements[1]).toBe(current[0].elements[1]);
    expect(result.removedIds).toEqual(['oldChild']);
    expect(result.elementsMap.oldChild).toBeUndefined();
    expect(result.elementsMap.newChild.type).toBe('Text');
    expect(result.elementsMap.title.type).toBe('Title');
  });

  it('keeps the current mount point and parent even when the model moved the element', () => {
    const current = [node('page', 'Page', [node('box', 'Div', [node('target', 'Div', [], 'box')])])];
    const incoming = [node('page', 'Page', [node('target', 'Card', [], 'other')])];

    const result = applyScopedPageSchema({
      currentElements: current,
      currentElementsMap: mapOf(entry('page'), entry('box'), entry('target')),
      incomingElements: incoming,
      incomingElementsMap: mapOf(entry('page'), entry('target', 'Card')),
      rootId: 'target',
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const replaced = result.elements[0].elements[0].elements[0];
    expect(replaced).toMatchObject({ id: 'target', type: 'Card', parentId: 'box' });
    expect(result.elements[0].elements).toHaveLength(1);
  });

  it('replaces a subtree nested in a named slot', () => {
    const current = [
      {
        ...node('card', 'Card', []),
        slots: [slot('header', [node('headerText', 'Text', [node('nested', 'Div')], 'card')])],
      },
    ];
    const incoming = [
      {
        ...node('card', 'Card', []),
        slots: [
          slot('header', [node('headerText', 'Text', [node('nested', 'Text', [node('added', 'Text')])], 'card')]),
        ],
      },
    ];

    const result = applyScopedPageSchema({
      currentElements: current,
      currentElementsMap: mapOf(entry('card'), entry('headerText', 'Text'), entry('nested')),
      incomingElements: incoming,
      incomingElementsMap: mapOf(entry('card'), entry('headerText', 'Text'), entry('nested', 'Text'), entry('added')),
      rootId: 'nested',
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.elements[0].slots?.[0].elements[0].elements[0].elements.map((item) => item.id)).toEqual(['added']);
    expect(result.elementsMap.nested.type).toBe('Text');
  });

  it('fails when either side no longer contains the element', () => {
    const current = [node('page', 'Page', [node('target')])];
    const missing = applyScopedPageSchema({
      currentElements: current,
      currentElementsMap: mapOf(entry('page'), entry('target')),
      incomingElements: [node('page', 'Page')],
      incomingElementsMap: mapOf(entry('page')),
      rootId: 'target',
    });
    expect(missing).toEqual({ ok: false, message: 'AI 结果里没有选中组件，无法局部应用' });

    const gone = applyScopedPageSchema({
      currentElements: [node('page', 'Page')],
      currentElementsMap: mapOf(entry('page')),
      incomingElements: [node('page', 'Page', [node('target')])],
      incomingElementsMap: mapOf(entry('page'), entry('target')),
      rootId: 'target',
    });
    expect(gone.ok).toBe(false);
    if (!gone.ok) expect(gone.message).toContain('已不在画布上');
  });
});
