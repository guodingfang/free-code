import { describe, expect, it, vi } from 'vitest';
import type { ApiDefinition } from '../../packages/types/src';
import { assembleRequest } from '../../packages/store/src/modules/data/requestPipeline';

const moduleId = '2112373170365976578';

function definition(overrides: Partial<ApiDefinition> = {}): ApiDefinition {
  return {
    id: 'api_1',
    name: '交易单位',
    sourceType: 'api',
    autoLoad: false,
    url: '/api/newEnergyShaanxi/manage/tradingUnit/list',
    method: 'POST',
    ...overrides,
  };
}

function assemble(options: {
  definition?: ApiDefinition;
  requestConfig?: Parameters<typeof assembleRequest>[0]['requestConfig'];
  moduleEnvs?: Parameters<typeof assembleRequest>[0]['moduleEnvs'];
  ruleContext?: Record<string, any>;
}) {
  return assembleRequest({
    definition: options.definition ?? definition(),
    requestConfig: options.requestConfig ?? {},
    moduleEnvs: options.moduleEnvs ?? {},
    pageModuleId: moduleId,
    ruleContext: options.ruleContext,
  });
}

describe('assembleRequest url composition', () => {
  it('maps the module apiPrefix to its baseUrl and leaves baseURL out', () => {
    const request = assemble({
      requestConfig: { env: 'dev' },
      moduleEnvs: {
        [moduleId]: { dev: { baseUrl: 'http://1.71.160.244:892/api', apiPrefix: '/api' } },
      },
    });

    expect(request.url).toBe('http://1.71.160.244:892/api/newEnergyShaanxi/manage/tradingUnit/list');
    expect(request.baseURL).toBeUndefined();
  });

  it('strips the duplicate prefix when the module has no env config', () => {
    const request = assemble({ requestConfig: { env: 'dev' }, moduleEnvs: { [moduleId]: {} } });

    // 剩下的一段由 pageApiClient 的实例 baseURL（/api）补回，最终只有一层 /api
    expect(request.url).toBe('/newEnergyShaanxi/manage/tradingUnit/list');
    expect(request.baseURL).toBeUndefined();
  });

  it('does not double the page apiPrefix when the url already carries it', () => {
    const request = assemble({ requestConfig: { apiPrefix: '/api' } });

    expect(request.url).toBe('/newEnergyShaanxi/manage/tradingUnit/list');
    expect(request.baseURL).toBe('/api');
  });

  it('keeps a different page apiPrefix as an outer gateway prefix', () => {
    const request = assemble({ requestConfig: { apiPrefix: '/gateway' } });

    expect(request.url).toBe('/api/newEnergyShaanxi/manage/tradingUnit/list');
    expect(request.baseURL).toBe('/gateway');
  });

  it('keeps relative urls that do not carry the base path', () => {
    const request = assemble({ definition: definition({ url: '/newEnergyShaanxi/list' }) });

    expect(request.url).toBe('/newEnergyShaanxi/list');
    expect(request.baseURL).toBeUndefined();
  });

  it('never rewrites absolute urls', () => {
    const request = assemble({
      definition: definition({ url: 'http://1.71.160.244:892/api/newEnergy/list' }),
      requestConfig: { apiPrefix: '/api' },
    });

    expect(request.url).toBe('http://1.71.160.244:892/api/newEnergy/list');
    expect(request.baseURL).toBe('/api');
  });

  it('does not touch sibling paths that merely start with the same text', () => {
    const request = assemble({ definition: definition({ url: '/apiary/list' }), requestConfig: { apiPrefix: '/api' } });

    expect(request.url).toBe('/apiary/list');
    expect(request.baseURL).toBe('/api');
  });
});

describe('assembleRequest module env headers', () => {
  const moduleEnvsWith = (headers: Record<string, string>) => ({
    [moduleId]: { dev: { baseUrl: 'http://gateway/api', apiPrefix: '/api', headers } },
  });

  it('keeps literal header values as they are', () => {
    const request = assemble({
      requestConfig: { env: 'dev' },
      moduleEnvs: moduleEnvsWith({ 'X-Tenant': 'shaanxi' }),
      ruleContext: { vars: { token: 't1' } },
    });

    expect(request.headers).toEqual({ 'X-Tenant': 'shaanxi' });
  });

  it('resolves {{ vars.x }} at request time', () => {
    const request = assemble({
      requestConfig: { env: 'dev' },
      moduleEnvs: moduleEnvsWith({ Authorization: 'Bearer {{ vars.token }}' }),
      ruleContext: { vars: { token: 'abc' } },
    });

    expect(request.headers.Authorization).toBe('Bearer abc');
  });

  it('reads storage through the same expression context', () => {
    const request = assemble({
      requestConfig: { env: 'dev' },
      moduleEnvs: moduleEnvsWith({
        'X-User': '{{ localStorage.getItem("userId") }}',
        'X-Seq': '{{ sessionStorage.json("seq") }}',
      }),
      ruleContext: {
        localStorage: { getItem: (key: string) => (key === 'userId' ? 'u-9' : undefined) },
        sessionStorage: { json: (key: string) => (key === 'seq' ? 7 : undefined) },
      },
    });

    expect(request.headers['X-User']).toBe('u-9');
    expect(request.headers['X-Seq']).toBe('7');
  });

  it('sends an object read from storage as JSON text, not [object Object]', () => {
    const request = assemble({
      requestConfig: { env: 'dev' },
      moduleEnvs: moduleEnvsWith({ 'X-Org': '{{ localStorage.value("org") }}' }),
      ruleContext: { localStorage: { value: (key: string) => (key === 'org' ? { id: 7, name: 'a' } : undefined) } },
    });

    expect(request.headers['X-Org']).toBe('{"id":7,"name":"a"}');
  });

  it('sends an array read from storage as JSON text', () => {
    const request = assemble({
      requestConfig: { env: 'dev' },
      moduleEnvs: moduleEnvsWith({ 'X-Roles': '{{ sessionStorage.value("roles") }}' }),
      ruleContext: { sessionStorage: { value: () => ['admin', 'viewer'] } },
    });

    expect(request.headers['X-Roles']).toBe('["admin","viewer"]');
  });

  it('stringifies non-string results, so a numeric token keeps its digits', () => {
    const request = assemble({
      requestConfig: { env: 'dev' },
      moduleEnvs: moduleEnvsWith({ 'X-Seq': '{{ vars.seq }}' }),
      ruleContext: { vars: { seq: 0 } },
    });

    expect(request.headers['X-Seq']).toBe('0');
  });

  it('sends an empty value when the expression resolves to nothing (same as setHeader)', () => {
    const request = assemble({
      requestConfig: { env: 'dev' },
      moduleEnvs: moduleEnvsWith({ 'X-Bad': '{{ vars.missing.deep }}' }),
      ruleContext: { vars: {} },
    });

    expect(request.headers['X-Bad']).toBe('');
  });

  it('lets the interface header override the resolved env header on the same key', () => {
    const request = assemble({
      definition: definition({ headers: { Authorization: 'token-from-api' } }),
      requestConfig: { env: 'dev' },
      moduleEnvs: moduleEnvsWith({ Authorization: 'Bearer {{ vars.token }}' }),
      ruleContext: { vars: { token: 'abc' } },
    });

    expect(request.headers.Authorization).toBe('token-from-api');
  });

  it('leaves headers untouched when no context is passed', () => {
    const request = assemble({
      requestConfig: { env: 'dev' },
      moduleEnvs: moduleEnvsWith({ Authorization: 'Bearer {{ vars.token }}' }),
    });

    expect(request.headers.Authorization).toBe('Bearer {{ vars.token }}');
  });
});

describe('环境请求头的数组拼接', () => {
  it('list(k, sep) 发成逗号串，不是 JSON 数组', () => {
    const request = assemble({
      requestConfig: { env: 'dev' },
      moduleEnvs: {
        [moduleId]: {
          dev: {
            baseUrl: 'http://gateway/api',
            apiPrefix: '/api',
            headers: { tenantIdList: '{{ localStorage.list("ids", ",") }}' },
          },
        },
      },
      ruleContext: {
        localStorage: {
          list: (key: string, sep?: string) => (key === 'ids' ? ['1', '2'].join(sep ?? ',') : undefined),
        },
      },
    });

    expect(request.headers.tenantIdList).toBe('1,2');
  });
});

describe('环境请求头求值为空时的可见性', () => {
  it('读不到存储 key 的头按空串发送，并有一次性告警', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const request = assemble({
      requestConfig: { env: 'dev' },
      moduleEnvs: {
        [moduleId]: {
          dev: {
            baseUrl: 'http://gateway/api',
            apiPrefix: '/api',
            headers: { token: '{{ localStorage.getItem("token") }}' },
          },
        },
      },
      // 存储里没有 token：getItem 返回 undefined
      ruleContext: { localStorage: { getItem: () => undefined } },
    });

    expect(request.headers.token).toBe('');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('请求头 token 求值为空'));
    warn.mockRestore();
  });
});
