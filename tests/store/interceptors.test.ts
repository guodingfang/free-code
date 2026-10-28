import { describe, expect, it, vi } from 'vitest';
import { applyAfter, applyBefore, activeRules } from '../../packages/store/src/modules/interceptors';

const baseRequest = () => ({
  url: '/api/demo',
  method: 'POST',
  headers: { 'content-type': 'application/json' } as Record<string, string>,
  params: {} as Record<string, any>,
  timeout: undefined as number | undefined,
  data: { user: { name: 'old' } } as any,
});

describe('activeRules', () => {
  it('keeps rules unless they are explicitly disabled', () => {
    expect(
      activeRules([{ op: 'a' }, { op: 'b', enabled: false }, { op: 'c', enabled: true }]).map((rule) => rule.op),
    ).toEqual(['a', 'c']);
    expect(activeRules(undefined)).toEqual([]);
  });
});

describe('applyBefore', () => {
  it('applies header / param / body / timeout mutations in order', () => {
    const request = baseRequest();
    applyBefore(
      [
        { op: 'setHeader', key: 'x-token', value: '{{ vars.token }}' },
        { op: 'delHeader', key: 'content-type' },
        { op: 'setParam', key: 'page', value: '{{ vars.page }}' },
        { op: 'setBody', path: 'user.name', value: '{{ vars.name }}' },
        { op: 'setTimeout', value: '5000' },
      ],
      request,
      { vars: { token: 't1', page: 2, name: 'Ada' } },
    );

    expect(request.headers).toEqual({ 'x-token': 't1' });
    expect(request.params).toEqual({ page: 2 });
    expect(request.data).toEqual({ user: { name: 'Ada' } });
    expect(request.timeout).toBe(5000);
  });

  it('replaces the whole body when path is empty', () => {
    const request = baseRequest();
    applyBefore([{ op: 'setBody', value: '{"flat":true}' }], request, {});
    expect(request.data).toBe('{"flat":true}');
  });

  it('skips disabled rules and rules whose when-condition is false', () => {
    const request = baseRequest();
    applyBefore(
      [
        { op: 'setHeader', key: 'a', value: '1', enabled: false },
        { op: 'setHeader', key: 'b', value: '2', when: '{{ vars.enabled }}' },
        { op: 'setHeader', key: 'c', value: '3', when: 'vars.count > 10' },
      ],
      request,
      { vars: { enabled: false, count: 1 } },
    );
    expect(request.headers['a']).toBeUndefined();
    expect(request.headers['b']).toBeUndefined();
    expect(request.headers['c']).toBeUndefined();
  });

  it('treats an unparsable condition as true and warns instead of silently skipping', () => {
    const request = baseRequest();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    applyBefore([{ op: 'setHeader', key: 'x', value: '1', when: '中文条件' }], request, {});
    expect(request.headers['x']).toBe('1');
    expect(warn).toHaveBeenCalled();
  });

  it('lets valueByEnv override the base value, including falsy values', () => {
    const apply = (env: string) => {
      const request = baseRequest();
      applyBefore(
        [{ op: 'setHeader', key: 'tenant', value: 'base', valueByEnv: { dev: 'dev', prd: false } }],
        request,
        {
          env,
        },
      );
      return request.headers['tenant'];
    };
    expect(apply('dev')).toBe('dev');
    expect(apply('prd')).toBe('false');
    expect(apply('test')).toBe('base');
  });

  it('short-circuits on mock and returns the payload', () => {
    const request = baseRequest();
    const result = applyBefore(
      [
        { op: 'setHeader', key: 'x', value: '1' },
        { op: 'mock', value: '{"rows":[]}' },
        { op: 'setHeader', key: 'y', value: '2' },
      ],
      request,
      {},
    );
    expect(result).toEqual({ kind: 'mock', data: '{"rows":[]}' });
    expect(request.headers['y']).toBeUndefined();
  });

  it('short-circuits on fail with the env-specific message', () => {
    const result = applyBefore(
      [{ op: 'fail', message: 'base error', valueByEnv: { dev: 'dev error' } }],
      baseRequest(),
      { env: 'dev' },
    );
    expect(result).toEqual({ kind: 'fail', message: 'dev error' });
  });

  it('returns undefined when nothing short-circuits', () => {
    expect(applyBefore([], baseRequest(), {})).toBeUndefined();
  });
});

describe('applyAfter', () => {
  it('picks a nested field', () => {
    expect(applyAfter([{ op: 'pick', path: 'data.list' }], 0, {}, {})).toBeUndefined();
    expect(applyAfter([{ op: 'pick', path: 'list' }], { list: [1, 2] }, {}, {})).toEqual([1, 2]);
  });

  it('replaces the whole payload with a resolved expression', () => {
    expect(applyAfter([{ op: 'replace', value: '{{ vars.rows }}' }], null, {}, { vars: { rows: [1] } })).toEqual([1]);
  });

  it('computes a column per row with row/index in context', () => {
    const rows = [{ name: 'a' }, { name: 'b' }];
    const result = applyAfter([{ op: 'setColumn', field: 'label', value: '{{ index }}:{{ row.name }}' }], rows, {}, {});
    expect(result).toEqual([
      { name: 'a', label: '0:a' },
      { name: 'b', label: '1:b' },
    ]);
  });

  it('supports a nested array path for setColumn', () => {
    const payload = { payload: { rows: [{ id: 1 }] } };
    const result = applyAfter(
      [{ op: 'setColumn', path: 'payload.rows', field: 'double', value: '{{ row.id * 2 }}' }],
      payload,
      {},
      {},
    );
    expect(result.payload.rows[0].double).toBe(2);
  });

  it('passes raw data to rules and keeps the transformed value', () => {
    const raw = { code: 0, data: [1] };
    expect(applyAfter([{ op: 'pick', path: 'data' }], raw, raw, {})).toEqual([1]);
  });
});
