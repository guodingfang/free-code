import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { resolveRuntimeMockConfig } from '../../packages/types/src/runtimeMock';
import { buildRuntimeMockData } from '../../packages/renderer/src/runtime-mock/mockData';
import { useDataStore } from '../../packages/store/src/modules/data';

const chartEntry = {
  id: 'chart1',
  type: 'ChartPro',
  config: {
    api: { apiId: 'api1', sourceField: '' },
    props: { xField: 'date', dataField: 'list', grids: [{ series: [{ field: 'amount', name: '金额' }] }] },
  },
};

const tableEntry = {
  id: 'table1',
  type: 'TablePro',
  config: {
    api: { apiId: 'api1', sourceField: '' },
    props: {
      dataField: 'list',
      columns: [
        { field: 'name', title: '名称' },
        { field: 'price', title: '价格' },
      ],
    },
  },
};

describe('resolveRuntimeMockConfig', () => {
  it('缺省不允许访客 Mock', () => {
    expect(resolveRuntimeMockConfig(undefined)).toEqual({ enabled: false });
    expect(resolveRuntimeMockConfig({})).toEqual({ enabled: false });
    expect(resolveRuntimeMockConfig({ runtimeMock: { enabled: true } })).toEqual({ enabled: true });
  });
});

describe('buildRuntimeMockData · 契约', () => {
  it('分页响应按 listField / totalField 生成合理行数据', () => {
    const result = buildRuntimeMockData(
      {
        id: 'api1',
        name: '查询',
        sourceType: 'api',
        autoLoad: true,
        contract: {
          responseData: [
            {
              name: 'list',
              type: 'array',
              items: {
                name: '',
                type: 'object',
                origin: 'manual',
                properties: [
                  { name: 'date', type: 'string', origin: 'manual' },
                  { name: 'amount', type: 'number', origin: 'manual' },
                ],
              },
              origin: 'manual',
            },
            { name: 'total', type: 'number', origin: 'manual' },
          ],
          pagination: { listField: 'list', totalField: 'total' },
        },
      } as any,
      { apiId: 'api1' },
    ) as any;
    expect(result.list).toHaveLength(6);
    expect(result.total).toBe(6);
    expect(result.list[0].date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(typeof result.list[0].amount).toBe('number');
  });

  it('responseIsArray 生成行数组', () => {
    const result = buildRuntimeMockData(
      {
        id: 'api1',
        sourceType: 'api',
        autoLoad: true,
        contract: {
          responseIsArray: true,
          responseData: [
            { name: 'id', type: 'integer', origin: 'manual' },
            { name: 'name', type: 'string', origin: 'manual' },
          ],
        },
      } as any,
      { apiId: 'api1' },
    ) as any[];
    expect(result).toHaveLength(6);
    expect(result[0].id).toBe(1);
    expect(typeof result[0].name).toBe('string');
  });
});

describe('buildRuntimeMockData · 组件字段与空结构', () => {
  it('无契约时用组件消费字段生成行（图表数值为 number）', () => {
    const result = buildRuntimeMockData({ id: 'api1', sourceType: 'api', autoLoad: true } as any, {
      apiId: 'api1',
      elementsMap: { chart1: chartEntry, table1: tableEntry } as any,
    }) as any;
    expect(result.list).toHaveLength(6);
    expect(result.list[0].date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(typeof result.list[0].amount).toBe('number');
    expect(typeof result.list[0].name).toBe('string');
    expect(typeof result.list[0].price).toBe('number');
  });

  it('无契约时用现有空结构补数据并更新 total', () => {
    const result = buildRuntimeMockData({ id: 'api1', sourceType: 'api', autoLoad: true } as any, {
      apiId: 'api1',
      elementsMap: { table1: tableEntry } as any,
      liveData: { list: [], total: 0 },
    }) as any;
    expect(result.list).toHaveLength(6);
    expect(result.total).toBe(6);
  });

  it('sourceField / dataField 组合成嵌套路径', () => {
    const nested = {
      ...chartEntry,
      config: { ...chartEntry.config, api: { apiId: 'api1', sourceField: 'data' } },
    };
    const result = buildRuntimeMockData({ id: 'api1', sourceType: 'api', autoLoad: true } as any, {
      apiId: 'api1',
      elementsMap: { chart1: nested } as any,
    }) as any;
    expect(Array.isArray(result.data.list)).toBe(true);
    expect(result.data.list).toHaveLength(6);
  });

  it('接口自带 mockData 优先', () => {
    const result = buildRuntimeMockData(
      { id: 'api1', sourceType: 'api', autoLoad: true, mockData: { custom: 1 } } as any,
      { apiId: 'api1' },
    );
    expect(result).toEqual({ custom: 1 });
  });

  it('查询条件驱动 mock：日期范围、分页条数与同名字段', () => {
    const tableWithType = {
      ...tableEntry,
      config: {
        ...tableEntry.config,
        props: {
          ...tableEntry.config.props,
          columns: [
            { field: 'type', title: '类型' },
            { field: 'price', title: '价格' },
          ],
        },
      },
    };
    const result = buildRuntimeMockData({ id: 'api1', sourceType: 'api', autoLoad: true } as any, {
      apiId: 'api1',
      elementsMap: { chart1: chartEntry, table1: tableWithType } as any,
      requestArgs: { startDate: '2026-12-09', endDate: '2026-12-16', pageSize: '3', type: '光伏' },
    }) as any;
    expect(result.list).toHaveLength(3);
    expect(result.list[0].date).toBe('2026-12-09');
    expect(result.list[2].date).toBe('2026-12-16');
    expect(result.list[0].type).toBe('光伏');
    expect(result.list[1].type).toBe('光伏');
  });
});

describe('dataStore 运行时 mock 覆盖', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('runtimeMocks 命中时不发请求，直接写入模拟数据', async () => {
    const store = useDataStore();
    store.definitions = {
      api1: { id: 'api1', name: '慢接口', sourceType: 'api', autoLoad: false, url: '/x' },
    } as any;
    store.setRuntimeMocks({ api1: { list: [{ name: 'mock' }] } });
    await store.load('api1');
    expect(store.states.api1.data).toEqual({ list: [{ name: 'mock' }] });
    expect(store.states.api1.loading).toBe(false);
  });

  it('清空 runtimeMocks 后不再命中覆盖', () => {
    const store = useDataStore();
    store.setRuntimeMocks({ api1: { list: [] } });
    store.setRuntimeMocks({});
    expect(store.runtimeMocks).toEqual({});
  });

  it('runtimeMocks 可以是生成函数，按本次请求参数生成', async () => {
    const store = useDataStore();
    store.definitions = {
      api1: { id: 'api1', name: '慢接口', sourceType: 'api', autoLoad: false, url: '/x' },
    } as any;
    store.setRuntimeMocks({
      api1: (ctx: any) => ({ echo: ctx.params?.keyword, rows: [{ name: ctx.params?.keyword }] }),
    });
    await store.load('api1', { keyword: '光伏' });
    expect(store.states.api1.data).toEqual({ echo: '光伏', rows: [{ name: '光伏' }] });
  });
});
