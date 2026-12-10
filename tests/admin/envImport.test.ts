import { describe, expect, it } from 'vitest';
import {
  importCommandLabel,
  importEnvForm,
  importSourcesOf,
  parseImportCommand,
} from '../../apps/admin/src/views/modules/detail/envImport';
import { cloneHeaderRows, headerRowOf, headerRowsEqual } from '../../apps/admin/src/views/modules/detail/headerRow';
import type { EnvForm } from '../../apps/admin/src/views/modules/detail/types';

/**
 * 模块环境配置的「跨环境一键导入」。
 *
 * 只改本地表单草稿（保存才落库），所以这里只钉住两件事：**导哪些字段**、**深拷贝**。
 */

const envForm = (overrides: Partial<EnvForm> = {}): EnvForm => ({
  apiPrefix: '/api',
  baseUrl: 'https://dev.example.com',
  timeout: 15000,
  headerRows: [headerRowOf('token', 'abc'), headerRowOf('tenantId', '{{ localStorage.getItem("tenantId") }}')],
  ...overrides,
});

describe('importSourcesOf / 文案', () => {
  it('来源环境不含自身，顺序按 ENV_KEYS', () => {
    expect(importSourcesOf('test')).toEqual(['dev', 'pre', 'prd']);
    expect(importSourcesOf('dev')).toEqual(['test', 'pre', 'prd']);
  });

  it('文案区分请求头与整份配置', () => {
    expect(importCommandLabel('test', 'headers')).toBe('从「测试」导入请求头');
    expect(importCommandLabel('prd', 'all')).toBe('从「生产」导入整份配置');
  });
});

describe('parseImportCommand', () => {
  it('解析合法 command', () => {
    expect(parseImportCommand('headers:test')).toEqual({ scope: 'headers', source: 'test' });
    expect(parseImportCommand('all:prd')).toEqual({ scope: 'all', source: 'prd' });
  });

  it('非法 scope / 未知环境 / 空串全部返回 null', () => {
    expect(parseImportCommand('nope:test')).toBeNull();
    expect(parseImportCommand('headers:stg')).toBeNull();
    expect(parseImportCommand('')).toBeNull();
    expect(parseImportCommand('headers')).toBeNull();
  });
});

describe('importEnvForm · 只导请求头', () => {
  it('请求头整体替换，地址相关字段保持不动', () => {
    const target = envForm({ baseUrl: 'https://prd.example.com', apiPrefix: '/prd', timeout: 30000 });
    const source = envForm({ headerRows: [headerRowOf('appId', '1'), headerRowOf('token', 'xyz')] });

    importEnvForm(target, source, 'headers');

    expect(target.headerRows.map((row) => row.key)).toEqual(['appId', 'token']);
    expect(target.baseUrl).toBe('https://prd.example.com');
    expect(target.apiPrefix).toBe('/prd');
    expect(target.timeout).toBe(30000);
  });

  it('导入后继续编辑不会改到来源环境（深拷贝）', () => {
    const target = envForm({ headerRows: [] });
    const source = envForm({ headerRows: [headerRowOf('token', 'abc')] });

    importEnvForm(target, source, 'headers');
    target.headerRows[0].key = 'changed';
    target.headerRows[0].storage.key = 'changed';

    expect(source.headerRows[0].key).toBe('token');
    expect(source.headerRows[0].storage.key).toBe('');
    expect(target.headerRows).toHaveLength(1);
  });

  it('来源为空时把目标清空（语义就是「照抄这份」）', () => {
    const target = envForm();
    importEnvForm(target, envForm({ headerRows: [] }), 'headers');
    expect(target.headerRows).toEqual([]);
  });

  it('两份一致时返回 false，供调用方提示「没有可导入的内容」', () => {
    const target = envForm();
    const source = envForm();
    expect(importEnvForm(target, source, 'headers')).toBe(false);
  });

  it('有差异时返回 true', () => {
    const target = envForm({ headerRows: [] });
    expect(importEnvForm(target, envForm(), 'headers')).toBe(true);
  });
});

describe('importEnvForm · 整份配置', () => {
  it('地址前缀 / Base URL / 超时 / 请求头全部照抄', () => {
    const target = envForm({ apiPrefix: '', baseUrl: '', timeout: undefined, headerRows: [] });
    const source = envForm({
      apiPrefix: '/gateway',
      baseUrl: 'https://test.example.com',
      timeout: 8000,
      headerRows: [headerRowOf('token', '{{ localStorage.getItem("token") }}')],
    });

    importEnvForm(target, source, 'all');

    expect(target).toMatchObject({ apiPrefix: '/gateway', baseUrl: 'https://test.example.com', timeout: 8000 });
    expect(target.headerRows).toHaveLength(1);
    expect(target.headerRows[0].source).toBe('storage');
  });

  it('只有地址不同也算有变化', () => {
    const target = envForm({ baseUrl: 'https://a' });
    const source = envForm({ baseUrl: 'https://b' });
    expect(importEnvForm(target, source, 'all')).toBe(true);
    expect(target.baseUrl).toBe('https://b');
  });
});

describe('cloneHeaderRows / headerRowsEqual', () => {
  it('clone 深拷贝 storage，不是共享引用', () => {
    const rows = [headerRowOf('token', '{{ localStorage.getItem("token") }}')];
    const copy = cloneHeaderRows(rows);
    copy[0].storage.key = 'other';
    expect(rows[0].storage.key).toBe('token');
  });

  it('相等判断覆盖值类型与存储控件三个字段', () => {
    const base = headerRowOf('token', 'abc');
    expect(headerRowsEqual([base], [headerRowOf('token', 'abc')])).toBe(true);
    expect(headerRowsEqual([base], [headerRowOf('token', 'abd')])).toBe(false);
    expect(headerRowsEqual([base], [headerRowOf('tokens', 'abc')])).toBe(false);
    expect(headerRowsEqual([base], [])).toBe(false);
  });
});
