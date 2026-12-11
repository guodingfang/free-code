import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getMock, authorizedGetMock } = vi.hoisted(() => ({ getMock: vi.fn(), authorizedGetMock: vi.fn() }));

vi.mock('../../packages/renderer/src/runtime/api/request', () => ({
  publicRendererRequestClient: { get: getMock },
  authorizedPublicRendererRequestClient: { get: authorizedGetMock },
  rendererRequestClient: { get: vi.fn(), post: vi.fn() },
}));

import { getPublishedPageApi } from '../../packages/renderer/src/runtime/api/modules/publishedPage';
import { toPublishedPageRuntime } from '../../packages/renderer/src/runtime/api/modules/publishedPageSnapshot';

function respond(data: unknown): void {
  getMock.mockResolvedValueOnce(data);
}

beforeEach(() => {
  getMock.mockReset();
  authorizedGetMock.mockReset();
});

describe('getPublishedPageApi', () => {
  it('returns null when the aggregate has no page', async () => {
    respond({ page: null });
    expect(await getPublishedPageApi('1')).toBeNull();
    expect(getMock).toHaveBeenCalledWith('/pages/published', { params: { id: '1' } });
  });

  it('reads test / pre snapshots through the token-bearing client', async () => {
    authorizedGetMock.mockResolvedValueOnce({ page: { pageId: '1' } });
    await getPublishedPageApi('1', 'test');
    expect(authorizedGetMock).toHaveBeenCalledWith('/pages/published', { params: { id: '1', env: 'test' } });
    expect(getMock).not.toHaveBeenCalled();

    authorizedGetMock.mockResolvedValueOnce({ page: { pageId: '1' } });
    await getPublishedPageApi('1', 'pre');
    expect(authorizedGetMock).toHaveBeenLastCalledWith('/pages/published', { params: { id: '1', env: 'pre' } });
  });

  it('keeps production on the anonymous client without an env param', async () => {
    respond({ page: { pageId: '1' } });
    await getPublishedPageApi('1', 'prod');
    expect(getMock).toHaveBeenCalledWith('/pages/published', { params: { id: '1' } });
    expect(authorizedGetMock).not.toHaveBeenCalled();
  });

  it('fills page config defaults and maps module / style sets', async () => {
    respond({
      page: {
        pageId: '2103034169192497154',
        pageName: '营收总览',
        moduleId: '2112373170365976578',
        config: { props: { env: 'dev' } },
        elements: [],
        elementsMap: {},
        events: [],
        apis: {},
        dicts: {},
        variables: [],
      },
      module: {
        id: '2112373170365976578',
        code: 'newEnergyShaanxi',
        name: '陕水新能源',
        status: 1,
        styleSetIds: [1, '2'],
        envs: { dev: { apiPrefix: '/api' } },
      },
      styleSets: [
        {
          id: 9,
          code: 'light',
          name: '浅色',
          description: '',
          status: 1,
          tokens: { '--x': 'y' },
          createdAt: '',
          updatedAt: '',
        },
      ],
    });

    const runtime = await getPublishedPageApi('2103034169192497154');
    expect(runtime?.page.pageId).toBe('2103034169192497154');
    expect(runtime?.page.moduleId).toBe('2112373170365976578');
    expect(runtime?.page.config.props).toEqual({ env: 'dev' });
    expect(runtime?.page.config.api).toEqual({ sourceType: 'json', id: '', source: {}, sourceField: '' });
    expect(runtime?.page.config.microApp).toEqual({ enabled: false, themeMode: 'inherit' });
    expect(runtime?.page.dicts).toEqual([]);
    expect(runtime?.module).toMatchObject({
      id: '2112373170365976578',
      status: 'enabled',
      styleSetIds: ['1', '2'],
    });
    expect(runtime?.styleSets[0]).toMatchObject({ id: '9', status: 'enabled' });
  });

  it('normalizes the flat current-env module config returned by the aggregate', async () => {
    respond({
      page: { pageId: '1', pageName: '', config: {}, events: [], elements: [], elementsMap: {}, apis: {} },
      module: {
        id: '2112373170365976578',
        envs: { baseUrl: 'http://1.71.160.244:892/api', apiPrefix: '/api', headers: {} },
      },
    });

    const envs = (await getPublishedPageApi('1'))?.module?.envs;
    // 快照只带本次请求环境的配置；运行时按任意环境键都要取到同一份，否则 baseUrl 会被丢掉
    for (const key of ['dev', 'test', 'pre', 'prd'] as const) {
      expect(envs?.[key]).toEqual({ baseUrl: 'http://1.71.160.244:892/api', apiPrefix: '/api', headers: {} });
    }
  });

  it('merges module dicts with page-local entries, local items winning', async () => {
    respond({
      page: {
        pageId: '1',
        pageName: '',
        config: {},
        events: [],
        elements: [],
        elementsMap: {},
        dicts: [
          { dictType: 'trade_cycle', dictTypeName: '交易周期', items: [{ code: '1', label: '年度' }] },
          { dictType: 'rich', dictTypeName: '数据展现形式', source: { mode: 'reference', moduleId: 'm' } },
          { dictType: 'orphan', dictTypeName: '未聚合字典', source: { mode: 'reference', moduleId: 'm' } },
        ],
      },
      dicts: [
        {
          dictType: 'rich',
          dictTypeName: '数据展现形式',
          items: [{ code: 'multiDay24', label: '多日24点', sort: '1' }],
        },
        { dictType: 'other', dictTypeName: '其他', items: [{ code: 'a', label: 'A' }] },
      ],
    });

    const dicts = (await getPublishedPageApi('1'))?.page.dicts ?? [];
    const byType = Object.fromEntries(dicts.map((dict) => [dict.dictType, dict]));
    expect(byType.trade_cycle.items).toEqual([{ code: '1', label: '年度' }]);
    expect(byType.rich.items).toEqual([{ code: 'multiDay24', label: '多日24点', sort: 1 }]);
    expect(byType.other.items).toEqual([{ code: 'a', label: 'A' }]);
    // 快照条目已定稿：不能再留 reference，否则 dictStore 会再打需要登录态的 /dicts/list
    expect(byType.rich.source).toMatchObject({ mode: 'snapshot', moduleId: 'm' });
    expect(byType.orphan.items).toEqual([]);
    expect(byType.orphan.source).toMatchObject({ mode: 'snapshot', moduleId: 'm' });
  });

  it('normalizes legacy collections and dataSource source types at the snapshot boundary', async () => {
    respond({
      page: {
        pageId: '1',
        pageName: '',
        config: {},
        events: {},
        elements: [],
        elementsMap: {},
        dicts: {},
        variables: { v1: { name: 'v1', defaultValue: 1 } },
        apis: {
          legacy: {
            id: 'legacy',
            sourceType: 'dataSource',
            autoLoad: true,
            source: { mode: 'reference', moduleId: 'm' },
          },
        },
      },
      dataSources: [{ id: 'legacy', name: '旧数据源', sourceType: 'dataSource', url: '/api/legacy' }],
    });

    const page = (await getPublishedPageApi('1'))?.page;
    expect(page?.events).toEqual([]);
    expect(page?.dicts).toEqual([]);
    expect(page?.variables).toHaveLength(1);
    expect(page?.apis?.legacy).toMatchObject({ sourceType: 'api', name: '旧数据源', url: '/api/legacy' });
  });

  it('overrides reference variables but leaves local variables untouched', async () => {
    respond({
      page: {
        pageId: '1',
        pageName: '',
        config: {},
        events: [],
        elements: [],
        elementsMap: {},
        variables: [
          { name: 'local', defaultValue: 'keep', type: 'string', description: '' },
          {
            name: 'token',
            defaultValue: 'old',
            type: 'string',
            description: '',
            source: { mode: 'reference', moduleId: 'm' },
          },
        ],
      },
      variables: [
        { code: 'token', value: 'new', valueType: 'string', description: '令牌' },
        { code: 'unused', value: 1, valueType: 'number' },
      ],
    });

    const variables = (await getPublishedPageApi('1'))?.page.variables ?? [];
    expect(variables.find((variable) => variable.name === 'local')).toMatchObject({ defaultValue: 'keep' });
    expect(variables.find((variable) => variable.name === 'token')).toMatchObject({
      defaultValue: 'new',
      description: '令牌',
    });
    expect(variables.some((variable) => variable.name === 'unused')).toBe(false);
  });

  it('fills reference APIs from aggregated data sources and keeps page-local fields', async () => {
    respond({
      page: {
        pageId: '1',
        pageName: '',
        config: {},
        events: [],
        elements: [],
        elementsMap: {},
        apis: {
          api_self: { id: 'api_self', name: '静态', sourceType: 'static', autoLoad: true, data: [1] },
          api_ref: {
            id: '2115703141746597890',
            name: '旧名称',
            sourceType: 'api',
            autoLoad: true,
            url: '/old',
            method: 'POST',
            requestArgs: { page: 1 },
            contract: { fields: [] },
            source: { mode: 'reference', moduleId: 'm' },
          },
        },
      },
      dataSources: [
        {
          id: '2115703141746597890',
          name: '交易类型',
          sourceType: 'api',
          url: '/api/new',
          method: 'POST',
          headers: { tenantid: '1' },
          params: null,
          body: { dateDay: '2026-10-28' },
          result: { code: 'code', codeValue: 200, data: 'data', msg: 'msg' },
          mockData: [],
        },
      ],
    });

    const apis = (await getPublishedPageApi('1'))?.page.apis ?? {};
    expect(apis.api_self).toMatchObject({ name: '静态' });
    expect(apis.api_self.url).toBeUndefined();
    expect(apis.api_ref).toMatchObject({
      name: '交易类型',
      url: '/api/new',
      headers: { tenantid: '1' },
      requestArgs: { page: 1 },
      contract: { fields: [] },
      source: { mode: 'reference', moduleId: 'm' },
    });
  });
});

describe('快照归一：结构节点缺 type 时补齐', () => {
  it('只有 id 的节点，归一后带上 type / name', () => {
    // 真实故障：脚本产出的页面 elements 只有 id + elements。编辑器靠 elementsMap 补 type
    // 所以看不出问题，渲染端直接读 element.type 就把整棵子树静默跳过了。
    const data: any = {
      page: {
        pageId: '1',
        pageName: 'x',
        elements: [{ id: 'root', elements: [{ id: 'child', elements: [] }] }],
        elementsMap: {
          root: { id: 'root', type: 'PageContainer', name: '单页容器', config: { props: {}, style: {} } },
          child: { id: 'child', type: 'Div', name: '容器', config: { props: {}, style: {} } },
        },
      },
    };
    const runtime = toPublishedPageRuntime(data)!;
    expect(runtime.page.elements[0]).toMatchObject({ id: 'root', type: 'PageContainer', name: '单页容器' });
    expect((runtime.page.elements[0].elements || [])[0]).toMatchObject({ id: 'child', type: 'Div' });
  });

  it('归一幂等：已经完整的快照结果不变', () => {
    const data: any = {
      page: {
        pageId: '1',
        pageName: 'x',
        elements: [{ id: 'root', type: 'PageContainer', name: '单页容器', elements: [] }],
        elementsMap: {
          root: { id: 'root', type: 'PageContainer', name: '单页容器', config: { props: {}, style: {} } },
        },
      },
    };
    const once = toPublishedPageRuntime(data)!.page;
    const twice = toPublishedPageRuntime({ page: once } as any)!.page;
    expect(twice.elements[0]).toMatchObject({ id: 'root', type: 'PageContainer', name: '单页容器' });
  });
});

describe('预取缓存键', () => {
  it('按路径与按 pageId 不共用同一个槽（否则视图会命中那次无 pageId 的预取）', async () => {
    // 真实故障：main.ts 在挂载前预取一次（只带 pageId），
    // 视图里按 moduleSlug+path 取数时若键相同，就会命中那次空结果 → 「接口有数据、页面说不存在」。
    const { __runtimeKeyForTest } = await import('../../packages/renderer/src/runtime/pageRuntime');
    const byPath = __runtimeKeyForTest({ moduleSlug: 'm', pagePath: 'a/b', pageEnv: 'dev' });
    const byId = __runtimeKeyForTest({ pageId: '1', pageEnv: 'dev' });
    const empty = __runtimeKeyForTest({ pageEnv: 'dev' });
    expect(byPath).not.toBe(byId);
    expect(byPath).not.toBe(empty);
    expect(byId).not.toBe(empty);
  });

  it('同一定位方式、不同环境仍是两个槽', async () => {
    const { __runtimeKeyForTest } = await import('../../packages/renderer/src/runtime/pageRuntime');
    expect(__runtimeKeyForTest({ moduleSlug: 'm', pagePath: 'a', pageEnv: 'dev' })).not.toBe(
      __runtimeKeyForTest({ moduleSlug: 'm', pagePath: 'a', pageEnv: 'test' }),
    );
  });
});
