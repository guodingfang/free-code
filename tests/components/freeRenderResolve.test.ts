import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveConfig } from '../../packages/components/src/FreeRender/resolveConfig';
import { useDictStore } from '../../packages/store/src/modules/dict';
import { useVariableStore } from '../../packages/store/src/modules/variable';

/**
 * FreeRender 性能重构的等价性安全网：用当前实现生成 golden fixture，改动后必须逐字段一致。
 * 重新生成：UPDATE_FIXTURES=1 npx vitest run tests/components/freeRenderResolve.test.ts
 */
const FIXTURE_PATH = resolve(dirname(fileURLToPath(import.meta.url)), '../fixtures/freeRender/expected.json');
const UPDATE_FIXTURES = process.env.UPDATE_FIXTURES === '1';

const rowList = [
  { id: 1, name: '甲单位', price: 10, children: [{ id: 11, name: '甲-子' }] },
  { id: 2, name: '乙单位', price: 20, children: [] },
];

function createStates() {
  return {
    list: {
      loading: false,
      data: { list: rowList, total: 2 },
      error: null,
      rawData: { list: rowList, total: 2 },
    },
    loading: { loading: true, data: undefined, error: null, rawData: undefined },
    broken: { loading: false, data: undefined, error: 'network error', rawData: undefined },
  };
}

function createEntries(): Record<string, any> {
  return {
    /** 无数据源、纯静态配置 */
    plain: {
      id: 'plain',
      type: 'Text',
      config: {
        props: {
          text: '静态文本',
          nested: { label: '嵌套值', list: [1, 2, 3] },
        },
        style: { color: '#333', fontSize: '14px' },
      },
    },
    /** api 全量数据 + 表达式 + 混合文本 */
    apiFull: {
      id: 'apiFull',
      type: 'LineChart',
      config: {
        api: { apiId: 'list' },
        props: {
          title: '共 {{ apis.list.data.total }} 条',
          subtitle: '关键词：{{ vars.keyword }}',
          mixed: '静态前缀 {{ vars.count }} 静态后缀',
          brokenText: '保留原文：{{ vars.count + }}',
          series: [{ name: '价格', field: 'price' }],
          options: { label: '{{ vars.keyword }}', value: '{{ apis.list.data.total }}' },
        },
        style: { height: '320px' },
      },
    },
    /** sourceField + transforms 管道 */
    apiTransformed: {
      id: 'apiTransformed',
      type: 'TablePro',
      config: {
        api: {
          apiId: 'list',
          sourceField: 'list',
          transforms: [
            { type: 'rename', from: 'price', to: 'amount' },
            { type: 'setValue', field: 'label', value: '单位-{{ item.id }}' },
          ],
        },
        props: {
          dataField: '',
          columns: [
            { field: 'id', title: 'ID' },
            { field: 'amount', title: '金额' },
          ],
        },
      },
    },
    /** toDict 折叠（含 children 递归） */
    apiToDict: {
      id: 'apiToDict',
      type: 'TablePro',
      config: {
        api: {
          apiId: 'list',
          sourceField: 'list',
          transforms: [{ type: 'toDict', keyField: 'id', valueField: 'name' }],
        },
        props: { columns: [{ field: 'id', title: 'ID' }] },
      },
    },
    /** api 加载中 */
    apiLoading: {
      id: 'apiLoading',
      type: 'TablePro',
      config: { api: { apiId: 'loading' }, props: { columns: [{ field: 'id', title: 'ID' }] } },
    },
    /** api 失败（error 为字符串，JSON 可序列化） */
    apiError: {
      id: 'apiError',
      type: 'TablePro',
      config: { api: { apiId: 'broken' }, props: { columns: [] } },
    },
    /** 字典数据源 */
    dictSource: {
      id: 'dictSource',
      type: 'Radio',
      config: { api: { apiId: null, dictType: 'status' }, props: { label: '状态' } },
    },
    /** 三种 PropBinding + 嵌套绑定 */
    bindings: {
      id: 'bindings',
      type: 'Select',
      config: {
        props: {
          label: { __bind: 'var', varKey: 'keyword', staticValue: '静态占位' },
          loading: { __bind: 'api', apiId: 'list', path: 'total' },
          options: { __bind: 'dict', dictType: 'status', mode: 'options' },
          dictMap: { __bind: 'dict', dictType: 'status', mode: 'map' },
          nested: [{ __bind: 'api', apiId: 'list', path: 'list.0.name' }],
          missing: { __bind: 'var', varKey: 'notExist' },
        },
      },
    },
    /** 结构脚本：启用，读 vars 过滤列 */
    structureScript: {
      id: 'structureScript',
      type: 'TablePro',
      config: {
        api: { apiId: 'list', sourceField: 'list' },
        props: {
          dataField: '',
          columns: [
            { field: 'id', title: 'ID', width: 80 },
            { field: 'name', title: '名称' },
            { field: 'price', title: '价格' },
          ],
          columnsScript: "vars.showPrice ? base : base.filter((column) => column.field !== 'price')",
          columnsScriptEnabled: true,
        },
      },
    },
    /** 结构脚本：显式停用 → 原样返回可视化配置 */
    structureScriptDisabled: {
      id: 'structureScriptDisabled',
      type: 'TablePro',
      config: {
        props: {
          columns: [{ field: 'id', title: 'ID' }],
          columnsScript: 'base.filter(() => false)',
          columnsScriptEnabled: false,
        },
      },
    },
    /** 结构脚本：运行报错 → 回落 base */
    structureScriptError: {
      id: 'structureScriptError',
      type: 'TablePro',
      config: {
        props: {
          columns: [{ field: 'id', title: 'ID' }],
          columnsScript: 'throw new Error("boom")',
        },
      },
    },
    /** 空配置 / 缺配置 */
    emptyConfig: { id: 'emptyConfig', type: 'Div', config: {} },
    noConfig: { id: 'noConfig', type: 'Div' },
  };
}

function seedStores() {
  useVariableStore().setValue('keyword', '电费');
  useVariableStore().setValue('count', 3);
  useVariableStore().setValue('showPrice', false);
  useDictStore().setItems('status', [
    { code: '1', label: '启用' },
    { code: '0', label: '停用' },
  ]);
}

/** 与 JSON 对齐：丢掉 undefined 字段，让 fixture 可读且稳定 */
function normalize(value: unknown): unknown {
  return JSON.parse(JSON.stringify(value));
}

describe('resolveConfig golden fixture', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    seedStores();
  });

  it('保持解析结果不变', async () => {
    const entries = createEntries();
    const dataStore = { states: createStates(), ensureLoaded: () => {} } as any;
    const actual = normalize(
      Object.fromEntries(Object.entries(entries).map(([name, entry]) => [name, resolveConfig(entry, dataStore)])),
    );

    if (UPDATE_FIXTURES) {
      mkdirSync(dirname(FIXTURE_PATH), { recursive: true });
      writeFileSync(FIXTURE_PATH, `${JSON.stringify(actual, null, 2)}\n`, 'utf8');
    }

    const expected = JSON.parse(readFileSync(FIXTURE_PATH, 'utf8'));
    expect(actual).toEqual(expected);
  });

  it('状态变更后重新解析得到新值（缓存不得返回旧结果）', () => {
    const entries = createEntries();
    const states = createStates();
    const dataStore = { states, ensureLoaded: () => {} } as any;

    const before = resolveConfig(entries.apiFull, dataStore);
    expect((before.props as any).title).toBe('共 2 条');

    states.list.data = { list: [], total: 7 };
    const after = resolveConfig(entries.apiFull, dataStore);
    expect((after.props as any).title).toBe('共 7 条');
    expect((after.props as any).options.value).toBe(7);
  });
});
