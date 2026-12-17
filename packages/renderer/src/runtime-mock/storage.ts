export const RUNTIME_MOCK_STORAGE_PREFIX = 'free-code:runtime-mock:v1';

const MAX_IDS = 200;
const MAX_SNAPSHOT_BYTES = 200 * 1024;

export function normalizeRuntimeMockEnv(env?: string | null): string {
  const value = typeof env === 'string' ? env.trim().toLowerCase() : '';
  return value === 'dev' || value === 'test' || value === 'pre' || value === 'prod' ? value : 'prod';
}

export function runtimeMockStorageKey(pageId: string, env?: string | null): string {
  return `${RUNTIME_MOCK_STORAGE_PREFIX}:${encodeURIComponent(pageId)}:${normalizeRuntimeMockEnv(env)}`;
}

function getLocalStorage(): Storage | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

function readIds(raw: unknown): string[] {
  if (!raw || typeof raw !== 'object') return [];
  const source = raw as Record<string, unknown>;
  if (source.version !== 1 || !Array.isArray(source.apiIds)) return [];
  const result: string[] = [];
  const seen = new Set<string>();
  source.apiIds.forEach((item) => {
    if (typeof item !== 'string' || !item || seen.has(item)) return;
    seen.add(item);
    result.push(item);
    if (result.length >= MAX_IDS) return;
  });
  return result.slice(0, MAX_IDS);
}

/** 读取访客本地的接口 Mock 选择；不存在 / 坏数据 → null */
export function readRuntimeMockSnapshot(key: string): string[] | null {
  const storage = getLocalStorage();
  if (!storage || !key) return null;
  let raw: string | null;
  try {
    raw = storage.getItem(key);
  } catch {
    return null;
  }
  if (!raw) return null;
  if (raw.length > MAX_SNAPSHOT_BYTES) {
    clearRuntimeMockSnapshot(key);
    return null;
  }
  try {
    const ids = readIds(JSON.parse(raw));
    return ids.length ? ids : null;
  } catch {
    clearRuntimeMockSnapshot(key);
    return null;
  }
}

export function writeRuntimeMockSnapshot(key: string, apiIds: string[]): boolean {
  const storage = getLocalStorage();
  if (!storage || !key) return false;
  const ids = apiIds.filter((id, index) => !!id && apiIds.indexOf(id) === index).slice(0, MAX_IDS);
  if (!ids.length) return clearRuntimeMockSnapshot(key);
  try {
    storage.setItem(key, JSON.stringify({ version: 1, apiIds: ids }));
    return true;
  } catch {
    return false;
  }
}

export function clearRuntimeMockSnapshot(key: string): boolean {
  const storage = getLocalStorage();
  if (!storage || !key) return false;
  try {
    storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}
