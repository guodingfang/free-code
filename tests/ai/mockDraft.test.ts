import { describe, expect, it } from 'vitest';
import { buildMockContext, normalizeMockDraft, parseMockDraft } from '../../packages/ai/src/drafts/mockDraft';

describe('normalizeMockDraft', () => {
  it('accepts a plain object or array as the data body', () => {
    expect(normalizeMockDraft({ list: [], total: 0 }).value).toEqual({ list: [], total: 0 });
    expect(normalizeMockDraft([{ id: 1 }]).value).toEqual([{ id: 1 }]);
  });

  it('unwraps a mockData wrapper and ignores meta fields', () => {
    const parsed = normalizeMockDraft({ mockData: { list: [{ id: 1 }] }, explanation: '按契约生成' });
    expect(parsed.value).toEqual({ list: [{ id: 1 }] });
    expect(parsed.error).toBeUndefined();
  });

  it('keeps an enveloped body intact instead of unwrapping data', () => {
    expect(normalizeMockDraft({ code: 0, data: { list: [] } }).value).toEqual({ code: 0, data: { list: [] } });
    expect(normalizeMockDraft({ data: { list: [] } }).value).toEqual({ list: [] });
  });

  it('rejects empty, primitive and oversized output', () => {
    expect(normalizeMockDraft({}).value).toBeNull();
    expect(normalizeMockDraft('text').value).toBeNull();
    expect(normalizeMockDraft(null).error).toContain('JSON 对象或数组');
    expect(normalizeMockDraft({ mock: 'x' }).value).toBeNull();

    const oversized = normalizeMockDraft({ text: 'x'.repeat(310 * 1024) });
    expect(oversized.value).toBeNull();
    expect(oversized.error).toContain('过大');
  });
});

describe('parseMockDraft', () => {
  it('prefers structured schema over text', () => {
    const parsed = parseMockDraft({
      content: '{"a":1}',
      result: { schema: { list: [1] } },
    } as any);
    expect(parsed.value).toEqual({ list: [1] });
  });

  it('extracts JSON from a fenced block', () => {
    const parsed = parseMockDraft({ content: '说明\n```json\n[{ "name": "设备" }]\n```', result: {} } as any);
    expect(parsed.value).toEqual([{ name: '设备' }]);
  });

  it('reports a readable error when nothing parses', () => {
    const parsed = parseMockDraft({ content: '无结果', result: {} } as any);
    expect(parsed.value).toBeNull();
    expect(parsed.error).toContain('JSON');
  });
});

describe('buildMockContext', () => {
  it('projects the contract, current mock and sample within limits', () => {
    const rows = Array.from({ length: 5 }, (_, index) => ({
      name: `n${index}`,
      info: { nested: { deep: 'x' } },
      long: 'y'.repeat(200),
    }));
    const context = buildMockContext({
      name: '设备列表',
      method: 'POST',
      url: '/device/page',
      requestArgs: Array.from({ length: 60 }, (_, index) => ({ key: `k${index}`, value: '1', mode: 'body' })),
      contract: {
        responseData: [{ name: 'list', type: 'array', origin: 'sample' }],
        pagination: { listField: 'list', totalField: 'total' },
        updatedAt: '2026-10-01T00:00:00.000Z',
      },
      currentMock: { list: rows },
      sample: rows,
    });

    expect((context.api as Record<string, unknown>).name).toBe('设备列表');
    expect((context.requestArgs as unknown[]).length).toBe(50);
    expect(context.responseContract).toEqual([{ name: 'list', type: 'array', origin: 'sample' }]);
    expect(context.pagination).toEqual({ listField: 'list', totalField: 'total' });

    const currentMock = context.currentMock as Record<string, any>;
    expect(currentMock.list).toHaveLength(3);
    expect(currentMock.list[0].long).toHaveLength(120);
    expect(currentMock.list[0].info).toEqual({ nested: { deep: 'x' } });

    const sample = context.sample as Record<string, any>[];
    expect(sample).toHaveLength(3);
    expect(context.mockSchema).toBeTruthy();
  });
});
