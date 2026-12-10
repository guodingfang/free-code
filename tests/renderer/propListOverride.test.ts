import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { resolveConfig } from '../../packages/components/src/FreeRender/resolveConfig';
import { hasPropOverrides, readPropOverrides } from '../../packages/renderer/src/runtime-sort/propOverrides';
import { findOrderableList, listKeysOf } from '../../packages/types/src/orderable';
import { useVariableStore } from '../../packages/store/src/modules/variable';

/**
 * 访客对「组件内部有序列表」（数据卡片的数据项等）的排序覆盖。
 *
 * 这条链路踩过坑：渲染器里 `displayOverrideOf` 提前按 chart/table 判空返回，
 * 数据卡片没有这两类覆盖 → 永远拿不到 lists → 拖了没反应。这里把链路钉住。
 */

const dataStore = { states: {}, ensureLoaded: () => undefined };

const cardEntry = (override?: any) => ({
  id: 'card1',
  type: 'DataCard',
  config: {
    props: {
      dataList: [
        { label: 'A', value: '1' },
        { label: 'B', value: '2' },
        { label: 'C', value: '3' },
      ],
    },
    ...(override ? { displayOverride: override } : {}),
  },
});

const labelsOf = (entry: any) =>
  (resolveConfig(entry as any, dataStore as any).props.dataList as any[]).map((item) => item.label);

describe('列表覆盖 → 渲染', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    useVariableStore().syncVariables([]);
  });

  it('按键顺序生效', () => {
    expect(labelsOf(cardEntry({ lists: { dataCardItems: { order: ['C', 'A', 'B'] } } }))).toEqual(['C', 'A', 'B']);
  });

  it('隐藏生效，且不影响剩余顺序', () => {
    expect(labelsOf(cardEntry({ lists: { dataCardItems: { hidden: ['B'] } } }))).toEqual(['A', 'C']);
  });

  it('没有覆盖时原样（存量页面行为不变）', () => {
    expect(labelsOf(cardEntry())).toEqual(['A', 'B', 'C']);
  });

  it('未知键忽略，不产生空洞', () => {
    expect(labelsOf(cardEntry({ lists: { dataCardItems: { order: ['zzz', 'C'] } } }))).toEqual(['C', 'A', 'B']);
  });

  it('别的组件类型不会被误应用', () => {
    const entry: any = {
      id: 'text1',
      type: 'Text',
      config: { props: { text: 'x' }, displayOverride: { lists: { dataCardItems: { order: ['C'] } } } },
    };
    // 不崩、不改 props
    expect(resolveConfig(entry, dataStore as any).props).toMatchObject({ text: 'x' });
  });
});

describe('下标 → 键的翻译（访客覆盖用的就是这套）', () => {
  it('按下标取键，越界丢弃', () => {
    const def = findOrderableList('DataCard', 'dataCardItems')!;
    const keys = listKeysOf(def, cardEntry().config.props);
    expect(keys).toEqual(['A', 'B', 'C']);
    const picked = [2, 0].filter((index) => index >= 0 && index < keys.length).map((index) => keys[index]);
    expect(picked).toEqual(['C', 'A']);
  });
});

describe('读回本地快照', () => {
  it('lists 能被读回（否则刷新即丢失）', () => {
    const restored = readPropOverrides({
      chart: {},
      table: {},
      lists: { card1: { dataCardItems: { order: [2, 0, 1], hidden: [1] } } },
    });
    expect(restored.lists?.card1.dataCardItems).toEqual({ order: [2, 0, 1], hidden: [1] });
  });

  it('结构不合法时整条丢弃，不污染其他覆盖', () => {
    const restored = readPropOverrides({
      chart: {},
      table: {},
      lists: { card1: { dataCardItems: { order: 'bad', hidden: [1] } }, card2: 'nope' },
    });
    expect(restored.lists).toBeUndefined();
  });
});

describe('hasPropOverrides：判断「有没有调整」的唯一口径', () => {
  it('只有列表覆盖也算有调整（否则「恢复原始」判断会失效）', () => {
    expect(hasPropOverrides({ chart: {}, table: {}, lists: { card1: { k: { order: [0], hidden: [] } } } })).toBe(true);
  });

  it('全空 / undefined 返回 false', () => {
    expect(hasPropOverrides({ chart: {}, table: {}, lists: {} })).toBe(false);
    expect(hasPropOverrides(undefined)).toBe(false);
  });
});
