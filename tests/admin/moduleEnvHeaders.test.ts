import { describe, expect, it } from 'vitest';
import {
  blankHeaderRow,
  headerRowOf,
  headerValueOf,
  storageTextOf,
} from '../../apps/admin/src/views/modules/detail/headerRow';

/**
 * 模块环境请求头的表单态 ↔ 落盘文本。落盘只有 `Record<string, string>`，
 * 值类型靠文本形状反推，所以「存储读法」的序列化必须和拦截器完全一致。
 */

describe('headerRowOf', () => {
  it('普通文本按常量，原样保留', () => {
    expect(headerRowOf('X-Tenant', 'shaanxi')).toMatchObject({ source: 'const', value: 'shaanxi' });
  });

  it('含 {{ }} 的按表达式', () => {
    expect(headerRowOf('Authorization', 'Bearer {{ vars.token }}')).toMatchObject({
      source: 'expr',
      value: 'Bearer {{ vars.token }}',
    });
  });

  it('拦截器写出的存储读法反解成三个控件，三种读取方式各自还原', () => {
    expect(headerRowOf('X-User', '{{ sessionStorage.getItem("userId") }}')).toMatchObject({
      source: 'storage',
      storage: { kind: 'sessionStorage', key: 'userId', mode: 'text' },
    });
    expect(headerRowOf('X-Org', '{{localStorage.json("org")}}')).toMatchObject({
      source: 'storage',
      storage: { kind: 'localStorage', key: 'org', mode: 'json' },
    });
    expect(headerRowOf('X-Auto', '{{ localStorage.value("org") }}')).toMatchObject({
      source: 'storage',
      storage: { kind: 'localStorage', key: 'org', mode: 'auto' },
    });
  });

  it('key 里有引号 / 反斜杠也能反解', () => {
    const row = headerRowOf('X-Q', '{{ localStorage.getItem("a\\"b\\\\c") }}');
    expect(row.storage.key).toBe('a"b\\c');
  });

  it('手写的属性访问不是存储读法，按表达式保留原文', () => {
    expect(headerRowOf('X-User', '{{ localStorage.userId }}')).toMatchObject({
      source: 'expr',
      value: '{{ localStorage.userId }}',
    });
  });

  it('后端给的非字符串值转成文本，不抛错', () => {
    expect(headerRowOf('X-N', 3)).toMatchObject({ source: 'const', value: '3' });
    expect(headerRowOf('X-Null', null)).toMatchObject({ source: 'const', value: '' });
  });
});

describe('headerValueOf', () => {
  it('常量与表达式原样落盘', () => {
    expect(headerValueOf({ ...blankHeaderRow(), value: 'shaanxi' })).toBe('shaanxi');
    expect(headerValueOf({ ...blankHeaderRow(), source: 'expr', value: '{{ vars.token }}' })).toBe('{{ vars.token }}');
  });

  it('存储模式永远以控件为准，文本旧值不参与', () => {
    const row = { ...blankHeaderRow(), source: 'storage' as const, value: 'stale' };
    row.storage = { kind: 'localStorage', key: 'token', mode: 'text' };
    expect(headerValueOf(row)).toBe('{{ localStorage.getItem("token") }}');
  });

  it('存储 key 为空落空串，不写半截表达式', () => {
    const row = { ...blankHeaderRow(), source: 'storage' as const };
    row.storage = { kind: 'sessionStorage', key: '   ', mode: 'auto' };
    expect(headerValueOf(row)).toBe('');
  });
});

describe('storageTextOf', () => {
  it('自动 / 文本 / JSON 三种读法各自成文', () => {
    expect(storageTextOf({ kind: 'sessionStorage', key: 'token', mode: 'auto' })).toBe(
      '{{ sessionStorage.value("token") }}',
    );
    expect(storageTextOf({ kind: 'sessionStorage', key: 'token', mode: 'text' })).toBe(
      '{{ sessionStorage.getItem("token") }}',
    );
    expect(storageTextOf({ kind: 'localStorage', key: 'org', mode: 'json' })).toBe('{{ localStorage.json("org") }}');
  });

  it('空格保留在 key 里（与拦截器一致，只 trim 判空）', () => {
    expect(storageTextOf({ kind: 'localStorage', key: ' org ', mode: 'text' })).toBe(
      '{{ localStorage.getItem(" org ") }}',
    );
  });
});

describe('往返', () => {
  it('落盘文本再载入，值类型与控件都还原', () => {
    const origin = { ...blankHeaderRow(), key: 'X-Org', source: 'storage' as const };
    origin.storage = { kind: 'localStorage', key: 'org', mode: 'json' };
    const text = headerValueOf(origin);
    const restored = headerRowOf(origin.key, text);
    expect(restored).toMatchObject({ source: 'storage', key: 'X-Org' });
    expect(restored.storage).toEqual({ kind: 'localStorage', key: 'org', mode: 'json' });
  });
});

describe('数组拼接（list 读取）', () => {
  it('数组拼接 → .list(k, sep)，能反向解析回控件', () => {
    const text = storageTextOf({ kind: 'localStorage', key: 'tenantIdList', mode: 'list', join: ',' });
    expect(text).toBe('{{ localStorage.list("tenantIdList", ",") }}');

    const row = headerRowOf('tenantIdList', text);
    expect(row.source).toBe('storage');
    expect(row.storage).toEqual({ kind: 'localStorage', key: 'tenantIdList', mode: 'list', join: ',' });
    expect(headerValueOf(row)).toBe(text);
  });

  it('拼接模式没填分隔符时默认逗号', () => {
    expect(storageTextOf({ kind: 'localStorage', key: 'k', mode: 'list' })).toBe(
      '{{ localStorage.list("k", ",") }}',
    );
    expect(headerRowOf('k', '{{ localStorage.list("k", ";") }}').storage).toMatchObject({ mode: 'list', join: ';' });
  });

  it('自动模式仍是 value()，不会因为拼接过就变', () => {
    expect(storageTextOf({ kind: 'localStorage', key: 'k', mode: 'auto' })).toBe('{{ localStorage.value("k") }}');
    expect(storageTextOf({ kind: 'localStorage', key: 'k', mode: 'auto', join: ',' })).toBe(
      '{{ localStorage.value("k") }}',
    );
  });

  it('.list 无第二个参数时按逗号回填，保证再次保存仍然显式', () => {
    const row = headerRowOf('k', '{{ localStorage.list("k") }}');
    expect(row.storage).toMatchObject({ mode: 'list', key: 'k', join: ',' });
  });
});
