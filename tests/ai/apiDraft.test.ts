import { describe, expect, it } from 'vitest';
import {
  buildApiDraftContext,
  normalizeApiDraft,
  parseApiDraft,
  type ApiDraft,
} from '../../packages/ai/src/drafts/apiDraft';

describe('normalizeApiDraft', () => {
  it('keeps the whitelist and normalizes method, args and contract fields', () => {
    const parsed = normalizeApiDraft({
      name: '  分页查询设备  ',
      description: '按名称查询',
      method: 'post',
      url: '/device/page',
      requestArgs: [
        { key: 'page', value: 1, mode: 'QUERY' },
        { key: 'keyword', value: '{{ vars.keyword }}' },
        { key: '__proto__', value: 'x' },
        { key: '', value: '' },
      ],
      result: { code: 'code', codeValue: '0', data: 'data', message: 'message' },
      contract: {
        requestParams: [{ name: 'id', in: 'path', type: 'int', required: true }],
        requestBody: {
          type: 'object',
          properties: [{ name: 'pageSize', type: 'long' }],
        },
        responseData: [
          {
            name: 'list',
            type: 'array',
            items: { type: 'object', properties: [{ name: 'deviceName', type: 'str' }] },
          },
          { name: 'total', type: 'int' },
        ],
        pagination: { listField: 'list', totalField: 'total' },
      },
    });

    const draft = parsed.value as ApiDraft;
    expect(parsed.error).toBeUndefined();
    expect(draft.name).toBe('分页查询设备');
    expect(draft.method).toBe('POST');
    expect(draft.url).toBe('/device/page');
    expect(draft.requestArgs).toEqual([
      { key: 'page', value: '1', mode: 'query' },
      { key: 'keyword', value: '{{ vars.keyword }}', mode: 'body' },
    ]);
    expect(draft.result).toEqual({ code: 'code', codeValue: 0, data: 'data', msg: 'message' });
    expect(draft.contract?.requestParams?.[0]).toMatchObject({ name: 'id', in: 'path', type: 'integer' });
    expect(draft.contract?.requestBody).toMatchObject({ name: 'body', type: 'object' });
    expect(draft.contract?.requestBody?.properties?.[0]).toMatchObject({ name: 'pageSize', type: 'integer' });
    expect(draft.contract?.responseData?.[0]).toMatchObject({ name: 'list', type: 'array' });
    expect(draft.contract?.responseData?.[0].items?.properties?.[0]).toMatchObject({
      name: 'deviceName',
      type: 'string',
      origin: 'sample',
    });
    expect(draft.contract?.pagination).toEqual({ listField: 'list', totalField: 'total' });
    expect(typeof draft.contract?.updatedAt).toBe('string');
  });

  it('accepts a nested api object and ignores unknown top-level keys', () => {
    const parsed = normalizeApiDraft({
      api: { name: '设备详情', method: 'GET', url: '/device/1', model: 'x' },
      model: 'x',
    });
    const draft = parsed.value as ApiDraft;
    expect(draft.name).toBe('设备详情');
    expect(parsed.warnings?.join('')).toContain('已忽略字段');
  });

  it('drops invalid method and empty contract, and reports no usable content', () => {
    const parsed = normalizeApiDraft({ method: 'PATCH', contract: { responseData: [] } });
    expect(parsed.value).toBeNull();
    expect(parsed.error).toContain('没有可用');
  });

  it('defaults array items when they are missing', () => {
    const parsed = normalizeApiDraft({
      name: 'x',
      contract: { responseData: [{ name: 'list', type: 'array' }] },
    });
    const draft = parsed.value as ApiDraft;
    expect(draft.contract?.responseData?.[0].items).toEqual({ name: 'item', type: 'string', origin: 'sample' });
  });
});

describe('parseApiDraft', () => {
  it('prefers structured schema over text', () => {
    const parsed = parseApiDraft({
      content: '{"name":"text"}',
      result: { schema: { name: 'structured' }, content: '{"name":"inner"}' },
    } as any);
    expect((parsed.value as ApiDraft).name).toBe('structured');
  });

  it('extracts JSON from a fenced block when structured output is missing', () => {
    const parsed = parseApiDraft({
      content: '说明：\n```json\n{"name":"fenced","method":"DELETE","url":"/x"}\n```',
      result: {},
    } as any);
    expect((parsed.value as ApiDraft).method).toBe('DELETE');
  });

  it('returns a readable error when no JSON exists', () => {
    const parsed = parseApiDraft({ content: 'not json', result: {} } as any);
    expect(parsed.value).toBeNull();
    expect(parsed.error).toContain('JSON');
  });
});

describe('buildApiDraftContext', () => {
  it('carries current api and page variables within limits', () => {
    const context = buildApiDraftContext({
      name: 'current',
      method: 'POST',
      requestArgs: [{ key: 'page', value: '1', mode: 'body' }],
      variables: Array.from({ length: 60 }, (_, index) => ({ name: `v${index}`, type: 'string' })),
    });
    const current = context.currentApi as Record<string, unknown>;
    expect(current.name).toBe('current');
    expect(current.requestArgs).toEqual([{ key: 'page', value: '1', mode: 'body' }]);
    expect((context.pageVariables as unknown[]).length).toBe(50);
    expect(context.apiDraftSchema).toBeTruthy();
  });
});
