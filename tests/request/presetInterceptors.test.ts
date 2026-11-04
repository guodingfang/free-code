import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  authenticateResponseInterceptor,
  defaultResponseInterceptor,
  errorMessageResponseInterceptor,
} from '../../packages/request/src/request-client/preset-interceptors';

type Interceptor = { fulfilled: (value: any) => any; rejected: (error: any) => any };

const asInterceptor = (config: unknown) => config as Interceptor;

const response = (data: any, config: Record<string, any> = {}): any => ({
  data,
  status: 200,
  statusText: 'OK',
  headers: {},
  config: { responseReturn: 'data', ...config },
});

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
});

describe('defaultResponseInterceptor', () => {
  const interceptor = asInterceptor(
    defaultResponseInterceptor({ codeField: 'code', dataField: 'data', successCode: 0 }),
  );

  it('unwraps data on success', () => {
    expect(interceptor.fulfilled(response({ code: 0, data: { list: [1] } }))).toEqual({ list: [1] });
  });

  it('throws the original response when the business code does not match', () => {
    const failing = response({ code: 1002, data: null, message: '未认证' });
    try {
      interceptor.fulfilled(failing);
      expect.unreachable('should have thrown');
    } catch (error: any) {
      expect(error.data.code).toBe(1002);
      expect(error.data.message).toBe('未认证');
      expect(error.response).toBe(failing);
    }
  });

  it('honors responseReturn raw / body', () => {
    const raw = response({ code: 0, data: 1 }, { responseReturn: 'raw' });
    expect(interceptor.fulfilled(raw)).toBe(raw);
    expect(interceptor.fulfilled(response({ code: 0, data: 1 }, { responseReturn: 'body' }))).toEqual({
      code: 0,
      data: 1,
    });
  });

  it('supports a custom success-code predicate and a dataField resolver', () => {
    const custom = asInterceptor(
      defaultResponseInterceptor({
        codeField: 'status',
        dataField: (body) => body.result,
        successCode: (code) => code === 'OK',
      }),
    );
    expect(custom.fulfilled(response({ status: 'OK', result: 42 }))).toBe(42);
    expect(() => custom.fulfilled(response({ status: 'ERR', result: 0 }))).toThrow();
  });
});

describe('authenticateResponseInterceptor', () => {
  function createFakeClient() {
    return {
      isRefreshing: false,
      refreshTokenQueue: [] as ((token: string | null) => void)[],
      instance: { request: vi.fn() },
    } as any;
  }

  const build = (client: any, overrides: Record<string, any> = {}) =>
    asInterceptor(
      authenticateResponseInterceptor({
        client,
        doRefreshToken: async () => 'new-token',
        ...overrides,
      }),
    );

  it('refreshes once and replays the request for a 1002 envelope', async () => {
    const client = createFakeClient();
    client.instance.request.mockResolvedValue({ data: { code: 0, data: 'ok' }, status: 200, config: {} });
    const interceptor = build(client);

    const result = await interceptor.fulfilled(response({ code: 1002, data: null }));
    expect(client.instance.request).toHaveBeenCalledTimes(1);
    expect(client.instance.request.mock.calls[0][0].headers.get('authorization')).toBe('Bearer new-token');
    expect(result).toMatchObject({ data: { code: 0, data: 'ok' } });
  });

  it('hands the same token to queued requests instead of refreshing per request', async () => {
    const client = createFakeClient();
    client.instance.request.mockResolvedValue({ data: { code: 0, data: 'ok' }, status: 200, config: {} });
    client.isRefreshing = true;
    const interceptor = build(client);

    const pending = interceptor.fulfilled(response({ code: 1002, data: null }));
    expect(client.refreshTokenQueue).toHaveLength(1);
    client.refreshTokenQueue.splice(0).forEach((resolve: (token: string | null) => void) => resolve('shared-token'));

    await expect(pending).resolves.toBeDefined();
    expect(client.instance.request.mock.calls[0][0].headers.get('authorization')).toBe('Bearer shared-token');
  });

  it('replays with the current token instead of refreshing when the request carried a stale one', async () => {
    const client = createFakeClient();
    client.instance.request.mockResolvedValue({ data: { code: 0, data: 'ok' }, status: 200, config: {} });
    const doRefreshToken = vi.fn(async () => 'new-token');
    const interceptor = build(client, { doRefreshToken, getCurrentToken: () => 'fresh-token' });

    const result = await interceptor.fulfilled(
      response({ code: 1002, data: null }, { headers: { authorization: 'Bearer stale-token' } }),
    );

    expect(doRefreshToken).not.toHaveBeenCalled();
    expect(client.instance.request).toHaveBeenCalledTimes(1);
    expect(client.instance.request.mock.calls[0][0].headers.get('authorization')).toBe('Bearer fresh-token');
    expect(result).toMatchObject({ data: { code: 0, data: 'ok' } });
  });

  it('refreshes when the request already carried the current token', async () => {
    const client = createFakeClient();
    client.instance.request.mockResolvedValue({ data: { code: 0, data: 'ok' }, status: 200, config: {} });
    const doRefreshToken = vi.fn(async () => 'new-token');
    const interceptor = build(client, { doRefreshToken, getCurrentToken: () => 'same-token' });

    await interceptor.fulfilled(
      response({ code: 1002, data: null }, { headers: { authorization: 'Bearer same-token' } }),
    );

    expect(doRefreshToken).toHaveBeenCalledTimes(1);
  });

  it('refreshes when the request has no authorization header', async () => {
    const client = createFakeClient();
    client.instance.request.mockResolvedValue({ data: { code: 0, data: 'ok' }, status: 200, config: {} });
    const doRefreshToken = vi.fn(async () => 'new-token');
    const interceptor = build(client, { doRefreshToken, getCurrentToken: () => 'fresh-token' });

    await interceptor.fulfilled(response({ code: 1002, data: null }));

    expect(doRefreshToken).toHaveBeenCalledTimes(1);
  });

  it('replays a stale-token 401 with the current token', async () => {
    const client = createFakeClient();
    client.instance.request.mockResolvedValue({ data: { code: 0, data: 'ok' }, status: 200, config: {} });
    const doRefreshToken = vi.fn(async () => 'new-token');
    const interceptor = build(client, { doRefreshToken, getCurrentToken: () => 'fresh-token' });

    const error = {
      config: { url: '/orders', headers: { authorization: 'Bearer stale-token' } },
      response: { status: 401 },
    };

    await expect(interceptor.rejected(error)).resolves.toMatchObject({ data: { code: 0, data: 'ok' } });
    expect(doRefreshToken).not.toHaveBeenCalled();
    expect(client.instance.request.mock.calls[0][0].headers.get('authorization')).toBe('Bearer fresh-token');
  });

  it('falls back to re-authentication when the replay is still expired', async () => {
    const client = createFakeClient();
    const doReAuthenticate = vi.fn();
    const interceptor = build(client, { doReAuthenticate });

    await interceptor.fulfilled(response({ code: 1002, data: null }, { __authReplayed: true }));
    expect(doReAuthenticate).toHaveBeenCalledTimes(1);
    expect(client.instance.request).not.toHaveBeenCalled();
  });

  it('leaves excluded urls alone', async () => {
    const client = createFakeClient();
    const interceptor = build(client, { isRefreshExcluded: (url?: string) => url === '/auth/login' });

    await expect(
      interceptor.fulfilled(response({ code: 1002, data: null }, { url: '/auth/login' })),
    ).resolves.toBeDefined();
    expect(client.instance.request).not.toHaveBeenCalled();
  });

  it('only takes over HTTP 401 in the rejected branch', async () => {
    const client = createFakeClient();
    const interceptor = build(client);
    const networkError = { config: { url: '/x' }, message: 'Network Error' };

    await expect(interceptor.rejected(networkError)).rejects.toBe(networkError);
  });
});

describe('errorMessageResponseInterceptor', () => {
  it('maps transport failures and status codes to user-facing text', async () => {
    const makeErrorMessage = vi.fn();
    const interceptor = asInterceptor(errorMessageResponseInterceptor(makeErrorMessage));
    const request = { toString: () => 'AxiosError: Network Error', message: 'Network Error' };

    await expect(interceptor.rejected(request)).rejects.toBe(request);
    expect(makeErrorMessage).toHaveBeenCalledWith('网络错误，请稍后再重试。', request);

    const notFound = { message: 'Request failed', response: { status: 404 } };
    await expect(interceptor.rejected(notFound)).rejects.toBe(notFound);
    expect(makeErrorMessage).toHaveBeenLastCalledWith('请求的资源不存在，请刷新后重试。', notFound);
  });
});
