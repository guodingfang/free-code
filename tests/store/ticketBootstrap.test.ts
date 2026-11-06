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

const CONSUMED_TICKET_KEY = 'free-code:consumed-ticket:v1';

let storage: ReturnType<typeof createStorage>;
let session: ReturnType<typeof createStorage>;

beforeEach(() => {
  storage = createStorage();
  session = createStorage();
  vi.stubGlobal('localStorage', storage);
  vi.stubGlobal('sessionStorage', session);
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('BroadcastChannel', undefined);
  setActivePinia(createPinia());
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function loadStore(
  exchangeTicket = vi.fn(async () => ({
    token: 'new-access',
    refreshToken: 'new-refresh',
    expiresIn: 3600,
    user: { id: 1 } as any,
  })),
) {
  const storeModule = await import('../../packages/store/src/modules/user');
  storeModule.configureUserAuthApi({
    login: vi.fn(),
    fetchCurrentUser: vi.fn(async () => ({ code: 0, data: { user: { id: 1 }, permissions: [] } }) as any),
    requestTicket: vi.fn(),
    exchangeTicket,
    logout: vi.fn(async () => undefined),
  });
  return { storeModule, user: storeModule.useUserStore(), exchangeTicket };
}

describe('bootstrapFromTicket', () => {
  it('没有票据时什么都不做', async () => {
    const { storeModule, exchangeTicket } = await loadStore();
    await storeModule.bootstrapFromTicket(undefined, '');
    expect(exchangeTicket).not.toHaveBeenCalled();
  });

  it('首次兑换成功后记下票据，供刷新时复用', async () => {
    const { storeModule, user, exchangeTicket } = await loadStore();
    await storeModule.bootstrapFromTicket(undefined, 'ticket-1');

    expect(exchangeTicket).toHaveBeenCalledWith('ticket-1');
    expect(user.isLogin).toBe(true);
    expect(storage.getItem('token')).toBe('new-access');
    expect(session.getItem(CONSUMED_TICKET_KEY)).toBe('ticket-1');
  });

  it('同一张票据再次进入（刷新）且已登录时不再请求兑换', async () => {
    storage.setItem('token', 'existing-access');
    session.setItem(CONSUMED_TICKET_KEY, 'ticket-1');
    const { storeModule, user, exchangeTicket } = await loadStore();

    await storeModule.bootstrapFromTicket(undefined, 'ticket-1');

    expect(exchangeTicket).not.toHaveBeenCalled();
    expect(user.token).toBe('existing-access');
  });

  it('换了一张新票据仍正常兑换', async () => {
    storage.setItem('token', 'existing-access');
    session.setItem(CONSUMED_TICKET_KEY, 'ticket-1');
    const { storeModule, exchangeTicket } = await loadStore();

    await storeModule.bootstrapFromTicket(undefined, 'ticket-2');

    expect(exchangeTicket).toHaveBeenCalledWith('ticket-2');
    expect(session.getItem(CONSUMED_TICKET_KEY)).toBe('ticket-2');
  });

  it('已兑换过但本地没有登录态时仍然尝试兑换', async () => {
    session.setItem(CONSUMED_TICKET_KEY, 'ticket-1');
    const { storeModule, exchangeTicket } = await loadStore();

    await storeModule.bootstrapFromTicket(undefined, 'ticket-1');

    expect(exchangeTicket).toHaveBeenCalledWith('ticket-1');
  });
});
