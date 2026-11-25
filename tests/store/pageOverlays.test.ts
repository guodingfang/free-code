import { describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import type { ComItemType, ComponentEntryType } from '../../packages/types/src/index';
import { usePageStore } from '../../packages/store/src/modules/page';
import { normalizePageData } from '../../packages/store/src/modules/pageNormalize';

const node = (id: string): ComItemType => ({ id, type: 'Text', name: id, elements: [] });
const entry = (id: string): ComponentEntryType =>
  ({
    id,
    type: 'Text',
    name: id,
    config: { props: {}, style: {}, scopeCss: '', scopeStyle: {}, events: [], api: {}, source: '' },
    api: {},
    methods: [],
  }) as unknown as ComponentEntryType;

describe('page overlay layers', () => {
  it('normalizes overlay trees independently from the main tree', () => {
    const data = normalizePageData({
      elements: [{ id: 'main', type: 'Text', name: 'main' }],
      elementsMap: {},
      overlays: [
        {
          id: 'modal_1',
          kind: 'modal',
          name: '新增',
          title: '新增',
          visibleVar: 'overlay_1_visible',
          zIndex: 2100,
          elements: [{ id: 'form', type: 'Form', name: 'form', children: [{ id: 'input', type: 'Input' }] }],
          elementsMap: {},
          config: { events: [{ eventName: 'onConfirm', actions: [] }] },
        },
      ],
    });
    expect(data.elements).toHaveLength(1);
    expect(data.overlays).toHaveLength(1);
    expect(data.overlays[0].elementsMap.input).toBeTruthy();
    expect(data.overlays[0].config.events).toHaveLength(1);
    expect(data.overlays[0].zIndex).toBe(2100);
  });

  it('creates an auto visibility variable and keeps layer trees separate', () => {
    setActivePinia(createPinia());
    const store = usePageStore();
    const main = node('main');
    store.mainElements = [main];
    store.mainElementsMap = { main: entry('main') };
    store.elements = store.mainElements;
    store.elementsMap = store.mainElementsMap;

    const overlay = store.createOverlay('modal');
    expect(overlay.visibleVar).toBeTruthy();
    expect(store.variables?.find((item) => item.name === overlay.visibleVar)?.defaultValue).toBe(false);
    expect(store.activeLayerId).toBe(overlay.id);
    expect(store.elements).not.toBe(store.mainElements);

    const child = node('child');
    store.elements.push(child);
    store.elementsMap[child.id] = entry(child.id);
    store.switchLayer(null);

    expect(store.elements).toEqual([main]);
    expect(store.activeLayerId).toBeNull();

    store.switchLayer(overlay.id);
    expect(store.elements).toEqual([child]);

    const snapshot = store.buildPageSnapshot();
    expect(snapshot.elements).toEqual([main]);
    expect(snapshot.overlays?.[0]?.elements).toEqual([child]);
    expect(snapshot.mainElements).toBeUndefined();
    expect(snapshot.activeLayerId).toBeUndefined();
  });

  // 后端「缺省 = 保留旧值」：跟随模块必须显式发 null，否则切回跟随模块保存后仍是旧数组
  it('serializes follow-module style sets as null, not a missing key', () => {
    setActivePinia(createPinia());
    const store = usePageStore();
    store.setPageStyleSetIds(['12', '13']);

    expect(store.buildPageSnapshot().styleSetIds).toEqual(['12', '13']);

    store.setPageStyleSetIds([]);
    expect(store.buildPageSnapshot().styleSetIds).toEqual([]);

    store.setPageStyleSetIds(null);
    expect(store.styleSetIds).toBeUndefined();
    expect(store.buildPageSnapshot().styleSetIds).toBeNull();
  });
});
