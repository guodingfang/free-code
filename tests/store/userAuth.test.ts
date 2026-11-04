import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';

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
let windowTarget: EventTarget;

beforeEach(() => {
  storage = createStorage();
  windowTarget = new EventTarget();
  vi.stubGlobal('localStorage', storage);
  vi.stubGlobal('window', windowTarget);
  vi.stubGlobal('BroadcastChannel', undefined);
  setActivePinia(createPinia());
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function loadStore(logout = vi.fn(async () => undefined)) {
  const storeModule = await import('../../packages/store/src/modules/user');
  storeModule.configureUserAuthApi({
    login: vi.fn(),
    fetchCurrentUser: vi.fn(),
    requestTicket: vi.fn(),
    exchangeTicket: vi.fn(),
    logout,
  });
  return { storeModule, user: storeModule.useUserStore(), logout };
}

describe('user store 登录态清理', () => {
  it('clearSession 只清本地状态，不发登出请求', async () => {
    storage.setItem('token', 'access');
    storage.setItem('refresh_token', 'refresh');
    const { user, logout } = await loadStore();
    user.token = 'access';
    user.userInfo = { id: 1, username: 'user' } as any;
    user.permissions = ['pages'];

    user.clearSession();

    expect(user.token).toBe('');
    expect(user.userInfo).toBeNull();
    expect(user.permissions).toEqual([]);
    expect(storage.getItem('token')).toBeNull();
    expect(storage.getItem('refresh_token')).toBeNull();
    expect(logout).not.toHaveBeenCalled();
  });

  it('logout 先通知服务端再清本地', async () => {
    storage.setItem('token', 'access');
    storage.setItem('refresh_token', 'refresh');
    const { user, logout } = await loadStore();
    user.token = 'access';

    user.logout();

    expect(logout).toHaveBeenCalledWith({ token: 'access', refreshToken: 'refresh' });
    expect(user.token).toBe('');
    expect(storage.getItem('refresh_token')).toBeNull();
  });

  it('收到 auth:expired 事件后清空登录态', async () => {
    storage.setItem('token', 'access');
    const { user } = await loadStore();
    user.token = 'access';
    user.userInfo = { id: 1 } as any;

    windowTarget.dispatchEvent(new CustomEvent('auth:expired'));

    expect(user.token).toBe('');
    expect(user.userInfo).toBeNull();
    expect(storage.getItem('token')).toBeNull();
  });

  it('别的标签页清空令牌后，refreshed 事件同步清掉用户信息', async () => {
    storage.setItem('token', 'access');
    const { user } = await loadStore();
    user.token = 'access';
    user.userInfo = { id: 1 } as any;
    user.permissions = ['pages'];

    storage.removeItem('token');
    windowTarget.dispatchEvent(new CustomEvent('auth:refreshed'));

    expect(user.token).toBe('');
    expect(user.userInfo).toBeNull();
    expect(user.permissions).toEqual([]);
  });
});
