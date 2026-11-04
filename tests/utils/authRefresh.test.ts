import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ barePost: vi.fn(), replayRequest: vi.fn() }));

// axios 是 packages 级依赖，测试文件目录解析不到，不能 importOriginal；
// 这里只实现 authRefresh / 认证拦截器用到的那几个成员。
vi.mock('axios', () => {
  class MockAxiosHeaders {
    private store: Record<string, unknown> = {};
    static from(headers: unknown) {
      return headers instanceof MockAxiosHeaders ? headers : new MockAxiosHeaders(headers);
    }
    constructor(headers?: unknown) {
      if (!headers || typeof headers !== 'object') return;
      for (const [key, value] of Object.entries(headers as Record<string, unknown>)) this.set(key, value);
    }
    set(name: string, value: unknown) {
      this.store[name.toLowerCase()] = value;
      return this;
    }
    get(name: string) {
      return this.store[name.toLowerCase()] ?? null;
    }
    has(name: string) {
      return name.toLowerCase() in this.store;
    }
  }
  return {
    default: {
      // 换牌裸实例只用 post、重放裸实例只用 request
      create: vi.fn(() => ({ post: mocks.barePost, request: mocks.replayRequest })),
      isAxiosError: (error: unknown) => (error as { isAxiosError?: boolean } | undefined)?.isAxiosError === true,
      isCancel: () => false,
    },
    AxiosHeaders: MockAxiosHeaders,
  };
});

function createStorage(seed: Record<string, string> = {}) {
  const values = new Map(Object.entries(seed));
  return {
    get length() {
      return values.size;
    },
    key: (index: number) => [...values.keys()][index] ?? null,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
    clear: () => values.clear(),
  };
}

function createFakeClient() {
  let authInterceptor: { fulfilled: (value: any) => any; rejected: (error: any) => any } | undefined;
  const client: any = {
    isRefreshing: false,
    refreshTokenQueue: [] as ((token: string | null) => void)[],
    instance: {
      defaults: { baseURL: '/api' },
      request: vi.fn(async () => ({ data: { code: 0, data: 'ok' }, status: 200, config: {} })),
      interceptors: {
        response: {
          use: vi.fn((fulfilled: any, rejected: any) => {
            authInterceptor = { fulfilled, rejected };
          }),
        },
      },
    },
  };
  return {
    client,
    dispatch: (response: any) => authInterceptor!.fulfilled(response),
    dispatchRejected: (error: any) => authInterceptor!.rejected(error),
  };
}

const expiredEnvelope = (url = '/pages/list') => ({
  data: { code: 1002, message: '未认证' },
  status: 200,
  statusText: 'OK',
  headers: {},
  config: { responseReturn: 'data', url },
});

function httpError(status: number) {
  return Object.assign(new Error(`HTTP ${status}`), { isAxiosError: true, response: { status } });
}

function networkError() {
  return Object.assign(new Error('Network Error'), { isAxiosError: true });
}

let storage: ReturnType<typeof createStorage>;
let windowTarget: EventTarget;

beforeEach(() => {
  storage = createStorage();
  windowTarget = new EventTarget();
  vi.stubGlobal('localStorage', storage);
  vi.stubGlobal('window', windowTarget);
  vi.stubGlobal('BroadcastChannel', undefined);
  mocks.barePost.mockReset();
  mocks.replayRequest.mockReset();
  mocks.replayRequest.mockResolvedValue({ data: { code: 0, data: 'ok' }, status: 200, config: {} });
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const load = () => import('../../packages/utils/src/authRefresh');

function install(auth: typeof import('../../packages/utils/src/authRefresh')) {
  const fake = createFakeClient();
  auth.installAuthRefresh(fake.client);
  return fake;
}

describe('authRefresh 失效收尾', () => {
  it('4xx 换牌被拒：清凭据且只通知一次', async () => {
    storage.setItem('token', 'old');
    storage.setItem('refresh_token', 'rt-1');
    mocks.barePost.mockRejectedValue(httpError(401));

    const auth = await load();
    const reasons: string[] = [];
    auth.onAuthExpired((detail) => reasons.push(detail.reason));
    const fake = install(auth);

    const first = await fake.dispatch(expiredEnvelope());
    expect(first.data.code).toBe(1002);
    expect(storage.getItem('token')).toBeNull();
    expect(storage.getItem('refresh_token')).toBeNull();
    expect(reasons).toEqual(['refresh-rejected']);

    // 凭据已空：后续并发失败不再重复通知
    await fake.dispatch(expiredEnvelope());
    expect(reasons).toEqual(['refresh-rejected']);
  });

  it.each([429, 500])('换牌失败 %i 保留凭据且不通知', async (status) => {
    storage.setItem('token', 'old');
    storage.setItem('refresh_token', 'rt-1');
    mocks.barePost.mockRejectedValue(httpError(status));

    const auth = await load();
    const reasons: string[] = [];
    auth.onAuthExpired((detail) => reasons.push(detail.reason));
    const fake = install(auth);

    // 换不到令牌时拦截器交回原始响应，各端照旧走未登录分支
    await expect(fake.dispatch(expiredEnvelope())).resolves.toMatchObject({ data: { code: 1002 } });
    expect(storage.getItem('token')).toBe('old');
    expect(storage.getItem('refresh_token')).toBe('rt-1');
    expect(reasons).toEqual([]);
  });

  it('网络错误保留凭据且不通知', async () => {
    storage.setItem('token', 'old');
    storage.setItem('refresh_token', 'rt-1');
    mocks.barePost.mockRejectedValue(networkError());

    const auth = await load();
    const reasons: string[] = [];
    auth.onAuthExpired((detail) => reasons.push(detail.reason));
    const fake = install(auth);

    await expect(fake.dispatch(expiredEnvelope())).resolves.toMatchObject({ data: { code: 1002 } });
    expect(storage.getItem('refresh_token')).toBe('rt-1');
    expect(reasons).toEqual([]);
  });

  it('换牌成功：写双令牌、广播 refreshed、重放原请求', async () => {
    storage.setItem('token', 'old');
    storage.setItem('refresh_token', 'rt-1');
    mocks.barePost.mockResolvedValue({ data: { code: 0, data: { token: 'new-token', refreshToken: 'rt-2' } } });

    const auth = await load();
    const reasons: string[] = [];
    auth.onAuthExpired((detail) => reasons.push(detail.reason));
    const refreshed: string[] = [];
    windowTarget.addEventListener('auth:refreshed', () => refreshed.push('yes'));
    const fake = install(auth);

    const result = await fake.dispatch(expiredEnvelope());

    expect(mocks.barePost).toHaveBeenCalledTimes(1);
    expect(mocks.barePost.mock.calls[0][0]).toBe('/auth/refresh');
    expect(storage.getItem('token')).toBe('new-token');
    expect(storage.getItem('refresh_token')).toBe('rt-2');
    // 重放走无拦截器的裸实例，拿回原始响应交给原链上的解包拦截器
    expect(mocks.replayRequest).toHaveBeenCalledTimes(1);
    expect(mocks.replayRequest.mock.calls[0][0].headers.get('authorization')).toBe('Bearer new-token');
    expect(fake.client.instance.request).not.toHaveBeenCalled();
    expect(result).toMatchObject({ data: { code: 0, data: 'ok' } });
    expect(reasons).toEqual([]);
    expect(refreshed).toEqual(['yes']);
  });

  it('200 但没有 token：清凭据并通知', async () => {
    storage.setItem('token', 'old');
    storage.setItem('refresh_token', 'rt-1');
    mocks.barePost.mockResolvedValue({ data: { code: 0, data: {} } });

    const auth = await load();
    const reasons: string[] = [];
    auth.onAuthExpired((detail) => reasons.push(detail.reason));
    const fake = install(auth);

    await fake.dispatch(expiredEnvelope());
    expect(storage.getItem('token')).toBeNull();
    expect(reasons).toEqual(['refresh-unusable']);
  });

  it('只有 access token 没有 refresh token：通知并清空', async () => {
    storage.setItem('token', 'old');

    const auth = await load();
    const reasons: string[] = [];
    auth.onAuthExpired((detail) => reasons.push(detail.reason));
    const fake = install(auth);

    await fake.dispatch(expiredEnvelope());
    expect(reasons).toEqual(['refresh-unusable']);
    expect(storage.getItem('token')).toBeNull();
  });

  it('本来就没有凭据：不发通知', async () => {
    const auth = await load();
    const reasons: string[] = [];
    auth.onAuthExpired((detail) => reasons.push(detail.reason));
    const fake = install(auth);

    await fake.dispatch(expiredEnvelope());
    expect(reasons).toEqual([]);
  });

  it('两个客户端共享同一次换牌', async () => {
    storage.setItem('token', 'old');
    storage.setItem('refresh_token', 'rt-1');
    let resolvePost!: (value: unknown) => void;
    mocks.barePost.mockReturnValue(
      new Promise((resolve) => {
        resolvePost = resolve;
      }),
    );

    const auth = await load();
    const first = install(auth);
    const second = install(auth);

    const pendingFirst = first.dispatch(expiredEnvelope());
    const pendingSecond = second.dispatch(expiredEnvelope('/pages/detail'));
    expect(mocks.barePost).toHaveBeenCalledTimes(1);

    resolvePost({ data: { code: 0, data: { token: 'new-token', refreshToken: 'rt-2' } } });
    await Promise.all([pendingFirst, pendingSecond]);

    expect(mocks.replayRequest).toHaveBeenCalledTimes(2);
  });
});

describe('shouldSilenceAuthExpiredError', () => {
  it('未注册过期处理器时不静默（renderer / 子应用保留原有提示）', async () => {
    const auth = await load();
    expect(auth.shouldSilenceAuthExpiredError({ data: { code: 1002 }, config: { url: '/pages' } })).toBe(false);
  });

  it('凭据已清 + 1002/401 才静默，排除名单与其它业务码不静默', async () => {
    const auth = await load();
    auth.onAuthExpired(() => undefined);

    expect(auth.shouldSilenceAuthExpiredError({ data: { code: 1002 }, config: { url: '/pages' } })).toBe(true);
    expect(
      auth.shouldSilenceAuthExpiredError({ response: { status: 401, config: { url: '/pages' } }, config: {} }),
    ).toBe(true);
    expect(auth.shouldSilenceAuthExpiredError({ data: { code: 1003 }, config: { url: '/pages' } })).toBe(false);
    expect(auth.shouldSilenceAuthExpiredError({ data: { code: 1002 }, config: { url: '/auth/login' } })).toBe(false);

    storage.setItem('token', 'still-valid');
    expect(auth.shouldSilenceAuthExpiredError({ data: { code: 1002 }, config: { url: '/pages' } })).toBe(false);
  });
});
