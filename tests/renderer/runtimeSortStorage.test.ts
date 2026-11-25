import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  clearRuntimeSortSnapshot,
  normalizeRuntimeSortEnv,
  readRuntimeSortSnapshot,
  runtimeSortStorageKey,
  writeRuntimeSortSnapshot,
  type RuntimeSortSnapshot,
} from '../../packages/renderer/src/runtime-sort/storage';

class FakeStorage {
  private map = new Map<string, string>();
  blocked = false;

  getItem(key: string): string | null {
    if (this.blocked) throw new Error('blocked');
    return this.map.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    if (this.blocked) throw new Error('quota');
    this.map.set(key, String(value));
  }

  removeItem(key: string): void {
    if (this.blocked) throw new Error('blocked');
    this.map.delete(key);
  }

  has(key: string): boolean {
    return this.map.has(key);
  }
}

const snapshot = (overrides: Partial<RuntimeSortSnapshot> = {}): RuntimeSortSnapshot => ({
  version: 1,
  scope: 'sibling',
  savedAt: 1,
  placements: {
    a: { parentId: null, slot: null, index: 0 },
    b: { parentId: null, slot: null, index: 1 },
  },
  ...overrides,
});

const KEY = 'free-code:runtime-sort:v1:p1:prod';
let storage: FakeStorage;

beforeEach(() => {
  storage = new FakeStorage();
  Object.defineProperty(globalThis, 'window', {
    value: { localStorage: storage as unknown as Storage },
    configurable: true,
    writable: true,
  });
});

afterEach(() => {
  Reflect.deleteProperty(globalThis, 'window');
});

describe('runtimeSortStorageKey', () => {
  it('normalizes the environment and encodes the page id', () => {
    expect(normalizeRuntimeSortEnv('DEV')).toBe('dev');
    expect(normalizeRuntimeSortEnv('staging')).toBe('prod');
    expect(normalizeRuntimeSortEnv(undefined)).toBe('prod');
    expect(runtimeSortStorageKey('p 1', 'pre')).toBe('free-code:runtime-sort:v1:p%201:pre');
    expect(runtimeSortStorageKey('p1')).toBe(KEY);
  });
});

describe('read / write snapshot', () => {
  it('round-trips placements for the same scope', () => {
    expect(writeRuntimeSortSnapshot(KEY, snapshot())).toBe(true);
    // 读取结构现在是「位置 + 隐藏 + 内部覆盖」，位置部分与写入一致
    expect(readRuntimeSortSnapshot(KEY, 'sibling')).toEqual({
      placements: snapshot().placements,
      hiddenIds: [],
      props: null,
    });
  });

  it('隐藏项与位置覆盖相互独立：只有隐藏也能读回', () => {
    expect(writeRuntimeSortSnapshot(KEY, { ...snapshot(), placements: {}, hidden: ['a'] } as any)).toBe(true);
    expect(readRuntimeSortSnapshot(KEY, 'sibling')).toEqual({ placements: null, hiddenIds: ['a'], props: null });
  });

  it('refuses an empty key', () => {
    expect(writeRuntimeSortSnapshot('', snapshot())).toBe(false);
    expect(readRuntimeSortSnapshot('', 'sibling')).toBeNull();
  });

  it('returns null when nothing was saved', () => {
    expect(readRuntimeSortSnapshot(KEY, 'sibling')).toBeNull();
  });

  it('deletes snapshots from another scope instead of applying them', () => {
    writeRuntimeSortSnapshot(KEY, snapshot({ scope: 'flexible' }));
    expect(readRuntimeSortSnapshot(KEY, 'sibling')).toBeNull();
    expect(storage.has(KEY)).toBe(false);
  });

  it('deletes unknown versions and malformed payloads', () => {
    storage.setItem(KEY, JSON.stringify({ version: 2, scope: 'sibling', placements: {} }));
    expect(readRuntimeSortSnapshot(KEY, 'sibling')).toBeNull();
    expect(storage.has(KEY)).toBe(false);

    storage.setItem(KEY, '{not json');
    expect(readRuntimeSortSnapshot(KEY, 'sibling')).toBeNull();
    expect(storage.has(KEY)).toBe(false);
  });

  it('deletes placements whose shape is invalid', () => {
    storage.setItem(
      KEY,
      JSON.stringify({
        version: 1,
        scope: 'sibling',
        savedAt: 1,
        placements: { a: { parentId: null, slot: null, index: -1 } },
      }),
    );
    expect(readRuntimeSortSnapshot(KEY, 'sibling')).toBeNull();
    expect(storage.has(KEY)).toBe(false);
  });

  it('treats an empty placement map as no override and keeps the key', () => {
    storage.setItem(KEY, JSON.stringify(snapshot({ placements: {} })));
    expect(readRuntimeSortSnapshot(KEY, 'sibling')).toBeNull();
    expect(storage.has(KEY)).toBe(true);
  });

  it('survives a blocked localStorage', () => {
    storage.blocked = true;
    expect(writeRuntimeSortSnapshot(KEY, snapshot())).toBe(false);
    expect(readRuntimeSortSnapshot(KEY, 'sibling')).toBeNull();
    expect(clearRuntimeSortSnapshot(KEY)).toBe(false);
  });

  it('does nothing without a window', () => {
    Reflect.deleteProperty(globalThis, 'window');
    expect(readRuntimeSortSnapshot(KEY, 'sibling')).toBeNull();
    expect(writeRuntimeSortSnapshot(KEY, snapshot())).toBe(false);
  });
});
