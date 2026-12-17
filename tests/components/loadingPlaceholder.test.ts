import { describe, expect, it } from 'vitest';
import {
  collectBoundApiIds,
  collectBoundDictTypes,
  isElementDataLoading,
  resolveElementLoadingPlaceholder,
} from '../../packages/components/src/FreeRender/loadingPlaceholder';
import {
  resolveComponentLoadingPlaceholderConfig,
  resolveLoadingPlaceholderConfig,
} from '../../packages/types/src/loadingPlaceholder';

const stores = {
  states: {
    loadingApi: { loading: true },
    idleApi: { loading: false },
  },
  definitions: {
    pendingAuto: { autoLoad: true },
    manualApi: { autoLoad: false },
  },
  dicts: {
    loadingDict: { loading: true },
    idleDict: { loading: false },
  },
};

describe('页面 / 组件加载占位配置', () => {
  it('页面缺省开启，样式缺省骨架屏', () => {
    expect(resolveLoadingPlaceholderConfig(undefined)).toEqual({ enabled: true, mode: 'skeleton' });
    expect(resolveLoadingPlaceholderConfig({})).toEqual({ enabled: true, mode: 'skeleton' });
  });

  it('页面可关闭 / 切换 loading', () => {
    expect(resolveLoadingPlaceholderConfig({ loadingPlaceholder: { enabled: false } })).toEqual({
      enabled: false,
      mode: 'skeleton',
    });
    expect(resolveLoadingPlaceholderConfig({ loadingPlaceholder: { mode: 'loading' } })).toEqual({
      enabled: true,
      mode: 'loading',
    });
  });

  it('组件覆盖只覆盖显式字段，其余跟随页面', () => {
    const page = { loadingPlaceholder: { enabled: false, mode: 'loading' as const } };
    expect(resolveComponentLoadingPlaceholderConfig(page, undefined)).toEqual({ enabled: false, mode: 'loading' });
    expect(resolveComponentLoadingPlaceholderConfig(page, { enabled: true })).toEqual({
      enabled: true,
      mode: 'loading',
    });
    expect(resolveComponentLoadingPlaceholderConfig(page, { mode: 'skeleton' })).toEqual({
      enabled: false,
      mode: 'skeleton',
    });
  });
});

describe('数据源引用收集', () => {
  it('从 config.api、PropBinding 与表达式里收集 API id', () => {
    const ids = collectBoundApiIds({
      api: { apiId: 'a1' },
      props: {
        title: '共 {{ apis.a2.data.total }} 条',
        list: [{ value: { __bind: 'api', apiId: 'a3', path: 'x' } }],
        bracket: "{{ apis['a-4'].data.value }}",
      },
    });
    expect([...ids].sort()).toEqual(['a-4', 'a1', 'a2', 'a3']);
  });

  it('普通文本不会误判为 API 引用', () => {
    expect([...collectBoundApiIds({ props: { text: 'apis.list 是说明文字' } })].length).toBe(0);
  });

  it('收集字典来源：config.api.dictType 与 dict PropBinding', () => {
    const types = collectBoundDictTypes({
      api: { dictType: 'status' },
      props: { options: { __bind: 'dict', dictType: 'region', mode: 'options' } },
    });
    expect([...types].sort()).toEqual(['region', 'status']);
  });
});

describe('元素数据加载判定', () => {
  it('api 正在加载 → 加载中', () => {
    expect(isElementDataLoading({ api: { apiId: 'loadingApi' } }, stores)).toBe(true);
  });

  it('autoLoad 接口 state 尚未建立（nextTick 前）也算未加载', () => {
    expect(isElementDataLoading({ api: { apiId: 'pendingAuto' } }, stores)).toBe(true);
  });

  it('非 autoLoad 且从未请求的接口不算加载中（不永久占位）', () => {
    expect(isElementDataLoading({ api: { apiId: 'manualApi' } }, stores)).toBe(false);
  });

  it('PropBinding 引用的 api 加载中同样触发', () => {
    expect(isElementDataLoading({ props: { text: '{{ apis.loadingApi.data.name }}' } }, stores)).toBe(true);
  });

  it('字典加载中触发', () => {
    expect(isElementDataLoading({ api: { dictType: 'loadingDict' } }, stores)).toBe(true);
    expect(isElementDataLoading({ api: { dictType: 'idleDict' } }, stores)).toBe(false);
  });
});

describe('resolveElementLoadingPlaceholder', () => {
  const entry = { config: { api: { apiId: 'loadingApi' } } };

  it('默认显示骨架屏', () => {
    expect(resolveElementLoadingPlaceholder(entry, undefined, stores)).toEqual({
      bound: true,
      dataLoading: true,
      visible: true,
      mode: 'skeleton',
      suppressInternalLoading: true,
    });
  });

  it('页面关闭后不显示，但仍标记 dataLoading（用于抑制组件自身 loading）', () => {
    expect(resolveElementLoadingPlaceholder(entry, { loadingPlaceholder: { enabled: false } }, stores)).toEqual({
      bound: true,
      dataLoading: true,
      visible: false,
      mode: 'skeleton',
      suppressInternalLoading: true,
    });
  });

  it('组件覆盖关闭或切换样式优先生效', () => {
    expect(
      resolveElementLoadingPlaceholder(
        { config: { api: { apiId: 'loadingApi' }, loadingPlaceholder: { enabled: false } } },
        undefined,
        stores,
      ).visible,
    ).toBe(false);
    expect(
      resolveElementLoadingPlaceholder(
        { config: { api: { apiId: 'loadingApi' }, loadingPlaceholder: { mode: 'loading' } } },
        { loadingPlaceholder: { mode: 'skeleton' } },
        stores,
      ).mode,
    ).toBe('loading');
  });

  it('TablePro / ChartPro 默认显示通用 loading（与自身 loading 同步成同一套，不叠加）', () => {
    expect(
      resolveElementLoadingPlaceholder(
        { type: 'TablePro', config: { api: { apiId: 'loadingApi' } } },
        undefined,
        stores,
      ),
    ).toEqual({
      bound: true,
      dataLoading: true,
      visible: true,
      mode: 'loading',
      suppressInternalLoading: true,
    });
    expect(
      resolveElementLoadingPlaceholder(
        { type: 'ChartPro', config: { api: { apiId: 'loadingApi' } } },
        undefined,
        stores,
      ),
    ).toEqual({
      bound: true,
      dataLoading: true,
      visible: true,
      mode: 'loading',
      suppressInternalLoading: true,
    });
  });

  it('TablePro / ChartPro 选骨架屏时套通用骨架并压掉内部 loading', () => {
    expect(
      resolveElementLoadingPlaceholder(
        { type: 'ChartPro', config: { api: { apiId: 'loadingApi' }, loadingPlaceholder: { mode: 'skeleton' } } },
        undefined,
        stores,
      ),
    ).toEqual({
      bound: true,
      dataLoading: true,
      visible: true,
      mode: 'skeleton',
      suppressInternalLoading: true,
    });
  });

  it('原生加载组件在占位关闭时仍会压制自身 loading', () => {
    expect(
      resolveElementLoadingPlaceholder(
        { type: 'ChartPro', config: { api: { apiId: 'loadingApi' } } },
        { loadingPlaceholder: { enabled: false } },
        stores,
      ),
    ).toEqual({
      bound: true,
      dataLoading: true,
      visible: false,
      mode: 'loading',
      suppressInternalLoading: true,
    });
  });

  it('表单输入类组件默认不遮挡输入框（即使页面默认开启占位）', () => {
    expect(
      resolveElementLoadingPlaceholder({ type: 'Select', config: { api: { apiId: 'loadingApi' } } }, undefined, stores),
    ).toEqual({
      bound: true,
      dataLoading: false,
      visible: false,
      mode: 'skeleton',
      suppressInternalLoading: false,
    });
  });

  it('表单输入类组件明确开启时仍可显示占位', () => {
    expect(
      resolveElementLoadingPlaceholder(
        {
          type: 'Cascader',
          config: { api: { apiId: 'loadingApi' }, loadingPlaceholder: { enabled: true } },
        },
        undefined,
        stores,
      ),
    ).toEqual({
      bound: true,
      dataLoading: true,
      visible: true,
      mode: 'skeleton',
      suppressInternalLoading: true,
    });
  });
});
