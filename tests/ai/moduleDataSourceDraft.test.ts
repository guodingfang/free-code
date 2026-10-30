import { describe, expect, it } from 'vitest';
import {
  buildModuleDataSourceContext,
  formatModuleDataSourcePreview,
  normalizeModuleDataSourceDraft,
  parseModuleDataSourceDraft,
} from '../../packages/ai/src/drafts/moduleDataSourceDraft';

describe('normalizeModuleDataSourceDraft', () => {
  it('unwraps { api } and splits requestArgs by mode', () => {
    const parsed = normalizeModuleDataSourceDraft({
      api: {
        name: '分页查询设备',
        description: '按名称查询',
        method: 'post',
        url: '/device/page',
        requestArgs: [
          { key: 'page', value: 1, mode: 'QUERY' },
          { key: 'pageSize', value: 20, mode: 'body' },
          { key: '__proto__', value: 'x' },
          { key: '', value: '' },
        ],
        result: { code: 'code', codeValue: 0, data: 'data', message: 'message' },
        mockData: { list: [], total: 0 },
      },
    });

    expect(parsed.value).toMatchObject({
      code: '',
      name: '分页查询设备',
      description: '按名称查询',
      sourceType: 'api',
      autoLoad: true,
      url: '/device/page',
      method: 'POST',
      params: { page: 1 },
      body: { pageSize: 20 },
      mockData: { list: [], total: 0 },
      result: { code: 'code', codeValue: '0', data: 'data', msg: 'message' },
    });
  });

  it('keeps explicit params / body over the requestArgs split', () => {
    const parsed = normalizeModuleDataSourceDraft({
      code: 'user_list',
      method: 'GET',
      url: '/user/list',
      params: { page: 1 },
      requestArgs: [{ key: 'pageSize', value: 20, mode: 'query' }],
    });

    expect((parsed.value as any).params).toEqual({ page: 1 });
    expect((parsed.value as any).body).toBeUndefined();
  });

  it('normalizes a static data source and the default result mapping', () => {
    const parsed = normalizeModuleDataSourceDraft({
      code: 'device_static',
      name: '设备静态数据',
      sourceType: 'static',
      data: { list: [{ id: 1 }] },
    });

    expect((parsed.value as any).sourceType).toBe('static');
    expect((parsed.value as any).data).toEqual({ list: [{ id: 1 }] });
    expect((parsed.value as any).result).toEqual({ code: 'code', codeValue: '0', data: 'data', msg: 'msg' });
  });

  it('falls back to api / GET for unsupported enums and warns', () => {
    const parsed = normalizeModuleDataSourceDraft({
      code: 'x_data',
      sourceType: 'graphql',
      method: 'PATCH',
      url: '/x',
    });

    expect((parsed.value as any).sourceType).toBe('api');
    expect((parsed.value as any).method).toBe('GET');
    expect(parsed.warnings?.join('；')).toContain('来源类型');
    expect(parsed.warnings?.join('；')).toContain('请求方法 PATCH 不支持');
  });

  it('rejects existing codes, empty payloads and unreadable records', () => {
    const duplicate = normalizeModuleDataSourceDraft({ code: 'user_list', url: '/user' }, ['user_list']);
    expect(duplicate.error).toContain('已存在');

    expect(normalizeModuleDataSourceDraft({ code: 'user_list' }).error).toContain('没有可用');
    expect(normalizeModuleDataSourceDraft('不是 JSON').error).toContain('JSON');
  });

  it('sanitizes the code and ignores contract fields with a warning', () => {
    const parsed = normalizeModuleDataSourceDraft({
      code: 'User List',
      url: '/user/list',
      contract: { requestParams: [] },
    });

    expect((parsed.value as any).code).toBe('user_list');
    expect(parsed.warnings?.join('；')).toContain('已整理为 user_list');
    expect(parsed.warnings?.join('；')).toContain('contract');
  });
});

describe('parseModuleDataSourceDraft', () => {
  it('prefers structured schema over text', () => {
    const parsed = parseModuleDataSourceDraft({
      content: '{"name":"from_text","url":"/text"}',
      result: { schema: { name: 'from_schema', url: '/schema' }, content: '{"name":"from_text"}' },
    } as any);
    expect((parsed.value as any).name).toBe('from_schema');
  });

  it('extracts JSON from a fenced block and carries the stream explanation', () => {
    const parsed = parseModuleDataSourceDraft({
      content: '说明：\n```json\n{"code":"user_list","name":"用户列表","url":"/user/list"}\n```',
      result: { explanation: '从接口文档整理' },
    } as any);
    expect((parsed.value as any).code).toBe('user_list');
    expect((parsed.value as any).explanation).toBe('从接口文档整理');
  });

  it('returns a readable error when no JSON exists', () => {
    const parsed = parseModuleDataSourceDraft({ content: '不是 JSON', result: {} } as any);
    expect(parsed.value).toBeNull();
    expect(parsed.error).toContain('JSON');
  });
});

describe('buildModuleDataSourceContext', () => {
  it('caps existing data sources and carries modules / variables / current draft', () => {
    const context = buildModuleDataSourceContext({
      existing: Array.from({ length: 70 }, (_, index) => ({ code: `api_${index}`, method: 'GET' })),
      modules: Array.from({ length: 60 }, (_, index) => ({ name: `模块 ${index}` })),
      variables: Array.from({ length: 60 }, (_, index) => ({ name: `v${index}`, type: 'string' })),
      current: {
        code: 'user_list',
        name: '用户列表',
        description: '',
        sourceType: 'api',
        autoLoad: true,
        url: '/user/list',
        method: 'GET',
        result: { code: 'code', codeValue: '0', data: 'data', msg: 'msg' },
        expression: '',
        connection: '',
        sql: '',
        explanation: '',
      },
    });

    expect((context.existingDataSources as unknown[]).length).toBe(60);
    expect((context.modules as unknown[]).length).toBe(50);
    expect((context.pageVariables as unknown[]).length).toBe(50);
    expect((context.currentDataSource as any).code).toBe('user_list');
    expect(context.dataSourceSchema).toBeTruthy();
  });
});

describe('formatModuleDataSourcePreview', () => {
  it('prints the request line for api sources', () => {
    const text = formatModuleDataSourcePreview({
      code: 'device_page',
      name: '分页查询设备',
      description: '按名称查询',
      sourceType: 'api',
      autoLoad: true,
      url: '/device/page',
      method: 'POST',
      params: { page: 1 },
      result: { code: 'code', codeValue: '0', data: 'data', msg: 'msg' },
      expression: '',
      connection: '',
      sql: '',
      explanation: 'Query 放分页参数',
    });

    expect(text).toContain('编码：device_page');
    expect(text).toContain('类型：HTTP 接口');
    expect(text).toContain('请求：POST /device/page');
    expect(text).toContain('响应解析：code = 0');
    expect(formatModuleDataSourcePreview(null)).toBe('没有可应用的数据源');
  });
});
