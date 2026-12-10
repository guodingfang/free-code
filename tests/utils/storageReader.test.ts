import { describe, expect, it } from 'vitest';
import { headerText, localStorageReader, sessionStorageReader } from '../../packages/utils/src/storage';

/**
 * 存储只能放字符串：写对象 / 数组时约定先 `JSON.stringify`，读取侧负责还原。
 * `.value()` 是「自动」读取方式，`.getItem()` / `.json()` 保留给需要显式控制的场景。
 */

function installStorage(target: 'localStorage' | 'sessionStorage', values: Record<string, string>) {
  const memory = new Map<string, string>(Object.entries(values));
  const fake = {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => void memory.set(key, value),
  } as unknown as Storage;
  Object.defineProperty(globalThis, target, { value: fake, writable: true, configurable: true });
}

describe('StorageReader.value（自动解析）', () => {
  it('JSON 对象还原成对象', () => {
    installStorage('localStorage', { user: '{"id":7,"name":"a"}' });
    expect(localStorageReader.value('user')).toEqual({ id: 7, name: 'a' });
  });

  it('JSON 数组还原成数组', () => {
    installStorage('sessionStorage', { roles: '["admin","viewer"]' });
    expect(sessionStorageReader.value('roles')).toEqual(['admin', 'viewer']);
  });

  it('普通字符串原样返回', () => {
    installStorage('localStorage', { token: 'abc.def.ghi' });
    expect(localStorageReader.value('token')).toBe('abc.def.ghi');
  });

  it('数字 / 布尔保持字符串，避免把 token「1234」变成数值', () => {
    installStorage('localStorage', { seq: '1234', flag: 'true' });
    expect(localStorageReader.value('seq')).toBe('1234');
    expect(localStorageReader.value('flag')).toBe('true');
  });

  it('键不存在返回 undefined', () => {
    installStorage('localStorage', {});
    expect(localStorageReader.value('missing')).toBeUndefined();
  });

  it('内容坏掉的 JSON 按普通字符串返回，不抛错', () => {
    installStorage('localStorage', { broken: '{"a":' });
    expect(localStorageReader.value('broken')).toBe('{"a":');
  });

  it('getItem / json 的既有语义不变', () => {
    installStorage('localStorage', { org: '{"id":7}' });
    expect(localStorageReader.getItem('org')).toBe('{"id":7}');
    expect(localStorageReader.json('org')).toEqual({ id: 7 });
    expect(localStorageReader.json('nope')).toBeUndefined();
  });
});

describe('headerText', () => {
  it('字符串原样发', () => {
    expect(headerText('shaanxi')).toBe('shaanxi');
  });

  it('对象 / 数组转 JSON 文本，不发 [object Object]', () => {
    expect(headerText({ id: 7 })).toBe('{"id":7}');
    expect(headerText(['a', 'b'])).toBe('["a","b"]');
  });

  it('数字 / 布尔走 String，空值发空串', () => {
    expect(headerText(0)).toBe('0');
    expect(headerText(false)).toBe('false');
    expect(headerText(undefined)).toBe('');
    expect(headerText(null)).toBe('');
  });

  it('循环引用兜底成 String，不抛错', () => {
    const loop: Record<string, unknown> = {};
    loop.self = loop;
    expect(headerText(loop)).toBe('[object Object]');
  });
});

describe('list：数组读成拼接文本', () => {
  it('JSON 数组按分隔符拼接', () => {
    installStorage('localStorage', { list: '["1805486537895395329","1805493152522518530"]' });
    expect(localStorageReader.list('list', ',')).toBe('1805486537895395329,1805493152522518530');
    expect(localStorageReader.list('list')).toBe('1805486537895395329,1805493152522518530');
    expect(localStorageReader.list('list', '|')).toBe('1805486537895395329|1805493152522518530');
  });

  it('元素是数字也按字符串拼', () => {
    installStorage('localStorage', { nums: '[1,2,3]' });
    expect(localStorageReader.list('nums')).toBe('1,2,3');
  });

  it('不是数组时原样返回，不抛错（避免表达式落回原文）', () => {
    installStorage('localStorage', { text: 'a,b', obj: '{"a":1}', num: '42' });
    expect(localStorageReader.list('text')).toBe('a,b');
    expect(localStorageReader.list('obj')).toBe('{"a":1}');
    expect(localStorageReader.list('num')).toBe('42');
  });

  it('key 不存在返回 undefined', () => {
    installStorage('localStorage', {});
    expect(localStorageReader.list('missing')).toBeUndefined();
  });
});
