import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * 业务失败（HTTP 200 + 非零 code）必须变成 `ApiError`，调用点才能按 code 分支。
 *
 * 背景：`/api/agent/**` 曾在 2026-11 之前返回真实 4xx，之后统一为 HTTP 200。
 * 两条路径都要落成同一种错误形状，否则「1100 → 从列表移除」这类本地修正在
 * 其中一条路径上永远不触发。
 */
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

let storage: ReturnType<typeof createStorage>;
let axiosModule: typeof import('axios');

beforeEach(() => {
  storage = createStorage({ token: 'good-token', refresh_token: 'rt-1' });
  vi.stubGlobal('localStorage', storage);
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('BroadcastChannel', undefined);
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/**
 * 统一回 HTTP 200 + 指定信封：就是 agent 现在的真实行为。
 * ⚠️ 必须先装 adapter 再建客户端：`axios.create()` 在创建时合并 defaults，
 * 客户端建好之后再改 `axios.defaults.adapter` 对已建实例无效。
 */
async function createClient(status: number, body: unknown) {
  axiosModule = await import('axios');
  axiosModule.default.defaults.adapter = async (config: any) => ({
    data: body,
    status,
    statusText: '',
    headers: {},
    config,
  });
  const { createPlatformRequestClient } = await import('../../packages/utils/src/platformRequest');
  const notifyError = vi.fn();
  const client = createPlatformRequestClient({ responseReturn: 'data', notifyError });
  return { client, notifyError };
}

describe('业务失败 → ApiError（带 code，供调用点分支）', () => {
  it('HTTP 200 + code 1100：转成 ApiError(1100) 并沿用后端中文文案', async () => {
    const { client } = await createClient(200, { code: 1100, message: '会话或分组不存在，或无权访问', data: null });

    await expect(client.post('/agent/conversations/rename', {})).rejects.toMatchObject({
      code: 1100,
      message: '会话或分组不存在，或无权访问',
    });
  });

  it('HTTP 200 + code 1001：参数校验失败也是业务错误，不是「网络异常」', async () => {
    const { client } = await createClient(200, { code: 1001, message: '参数校验失败', data: [] });

    await expect(client.post('/agent/conversations/rename', {})).rejects.toMatchObject({ code: 1001 });
  });

  it('HTTP 200 + code 5000：仍能拿到业务码，不会退化成通用 500 文案', async () => {
    const { client } = await createClient(200, { code: 5000, message: '服务端异常', data: null });

    await expect(client.post('/agent/x', {})).rejects.toMatchObject({ code: 5000, message: '服务端异常' });
  });

  it('HTTP 200 + code 0：正常返回 data，不构造任何错误', async () => {
    const { client, notifyError } = await createClient(200, { code: 0, message: '成功', data: { id: 'c1' } });

    await expect(client.post('/agent/conversations', {})).resolves.toEqual({ id: 'c1' });
    expect(notifyError).not.toHaveBeenCalled();
  });

  it('成功时不再出现「内部服务器错误」这类误报', async () => {
    const { client, notifyError } = await createClient(200, { code: 0, data: [] });
    await client.get('/agent/conversations/list');
    expect(notifyError).not.toHaveBeenCalled();
  });
});

describe('网关级 4xx（没有业务信封）不被误判成业务错误', () => {
  it('502 + HTML：仍走传输层文案，不构造 ApiError', async () => {
    const { client } = await createClient(502, '<html>Bad Gateway</html>');

    const error: any = await client.get('/agent/conversations/list').catch((reason: unknown) => reason);
    // 空 body / HTML 没有 code，不能伪装成业务码
    expect(error?.code).toBeUndefined();
  });

  it('空 body 的 4xx 也不会变成 ApiError', async () => {
    const { client } = await createClient(404, '');

    const error: any = await client.get('/missing').catch((reason: unknown) => reason);
    expect(error?.code).toBeUndefined();
  });
});
