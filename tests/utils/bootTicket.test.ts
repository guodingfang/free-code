import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let replaceState: ReturnType<typeof vi.fn>;

beforeEach(() => {
  replaceState = vi.fn();
  vi.stubGlobal('window', {
    location: { pathname: '/editor', search: '?pageId=p1', hash: '#ticket=abc' },
    history: { state: null, replaceState },
  });
  vi.stubGlobal('location', { hash: '#ticket=abc' });
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('bootTicket', () => {
  it('模块求值时就取走票据并把 hash 从地址栏抹掉', async () => {
    const { bootTicket } = await import('../../packages/utils/src/bootTicket');

    expect(bootTicket).toBe('abc');
    // 用 pathname + search 替换当前条目，保留 query（pageId）丢掉 fragment
    expect(replaceState).toHaveBeenCalledWith(null, '', '/editor?pageId=p1');
  });

  it('地址栏没有票据时为空串且不碰 history', async () => {
    vi.stubGlobal('location', { hash: '#/editor' });
    const { bootTicket } = await import('../../packages/utils/src/bootTicket');

    expect(bootTicket).toBe('');
    expect(replaceState).not.toHaveBeenCalled();
  });
});
