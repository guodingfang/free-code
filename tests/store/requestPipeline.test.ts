import { describe, expect, it } from 'vitest';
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
}) {
  return assembleRequest({
    definition: options.definition ?? definition(),
    requestConfig: options.requestConfig ?? {},
    moduleEnvs: options.moduleEnvs ?? {},
    pageModuleId: moduleId,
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
