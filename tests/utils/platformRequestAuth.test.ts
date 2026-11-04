import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// 用真实 axios 走完整拦截器链：本地存储 + 假 adapter 模拟网关，验证「1002 → 换牌 → 重放」不弹错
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

interface FakeCall {
  url: string;
  method: string;
  authorization: string | null;
}

let storage: ReturnType<typeof createStorage>;
let calls: FakeCall[];
let refreshCalls: number;
let axiosModule: typeof import('axios');

const envelope = (status: number, body: unknown, config: any) => ({
  data: body,
  status,
  statusText: '',
  headers: {},
  config,
});

beforeEach(() => {
  storage = createStorage();
  calls = [];
  refreshCalls = 0;
  vi.stubGlobal('localStorage', storage);
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('BroadcastChannel', undefined);
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function loadModules() {
  axiosModule = await import('axios');
  return import('../../packages/utils/src/platformRequest');
}

/** 模拟网关：旧令牌 → 200 + code 1002；/auth/refresh → 新令牌；新令牌 → code 0 */
function installAdapter(options: { refreshStatus?: number } = {}) {
  const { refreshStatus = 200 } = options;
  axiosModule.default.defaults.adapter = async (config: any) => {
    const url = String(config.url ?? '');
    const authorization = config.headers?.get?.('authorization') ?? null;
    calls.push({ url, method: String(config.method), authorization });

    if (url.includes('/auth/refresh')) {
      refreshCalls += 1;
      if (refreshStatus !== 200) {
        const error: any = Object.assign(new Error(`HTTP ${refreshStatus}`), { isAxiosError: true });
        error.config = config;
        error.response = { status: refreshStatus, data: { code: refreshStatus }, config };
        throw error;
      }
      return envelope(200, { code: 0, data: { token: 'new-token', refreshToken: 'rt-2' } }, config);
    }

    if (authorization === 'Bearer new-token') {
      return envelope(200, { code: 0, data: { ok: true } }, config);
    }
    return envelope(200, { code: 1002, data: null, message: '未认证或登录已过期' }, config);
  };
}

describe('platformRequest 令牌失效链路', () => {
  it('1002 → 换牌 → 重放：不弹错误提示', async () => {
    storage.setItem('token', 'old-token');
    storage.setItem('refresh_token', 'rt-1');
    const { createPlatformRequestClient } = await loadModules();
    installAdapter();

    const notifyError = vi.fn();
    const client = createPlatformRequestClient({ responseReturn: 'data', notifyError });
    const data = await client.get('/pages/list');

    expect(data).toEqual({ ok: true });
    expect(refreshCalls).toBe(1);
    expect(notifyError).not.toHaveBeenCalled();
    expect(storage.getItem('token')).toBe('new-token');
  });

  it('并发请求同时失效：只换一次牌，两个请求都拿到重放结果', async () => {
    storage.setItem('token', 'old-token');
    storage.setItem('refresh_token', 'rt-1');
    const { createPlatformRequestClient } = await loadModules();
    installAdapter();

    const notifyError = vi.fn();
    const client = createPlatformRequestClient({ responseReturn: 'data', notifyError });
    const results = await Promise.all([client.get('/pages/list'), client.get('/pages/detail')]);

    expect(results).toEqual([{ ok: true }, { ok: true }]);
    expect(refreshCalls).toBe(1);
    expect(notifyError).not.toHaveBeenCalled();
  });

  it('换牌被拒：过期处理器只通知一次，原始请求的错误提示被静默', async () => {
    storage.setItem('token', 'old-token');
    storage.setItem('refresh_token', 'rt-1');
    const { createPlatformRequestClient } = await loadModules();
    const { onAuthExpired } = await import('../../packages/utils/src/authRefresh');
    installAdapter({ refreshStatus: 401 });

    const expired = vi.fn();
    onAuthExpired(expired);
    const notifyError = vi.fn();
    const client = createPlatformRequestClient({ responseReturn: 'data', notifyError });

    await expect(client.get('/auth/user')).rejects.toBeTruthy();
    expect(refreshCalls).toBe(1);
    expect(expired).toHaveBeenCalledTimes(1);
    expect(notifyError).not.toHaveBeenCalled();
  });
});
