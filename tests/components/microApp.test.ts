import { describe, expect, it } from 'vitest';
import { parseJsonObject } from '../../packages/components/src/MicroApp/shared/parseJsonObject';
import { componentCatalog } from '../../packages/components/src/catalog';
import { componentRegistry, configRegistry } from '../../packages/components/src/FreeRender/registry';

describe('parseJsonObject', () => {
  it('treats empty values as configured-without-props', () => {
    expect(parseJsonObject('')).toEqual({ invalid: false });
    expect(parseJsonObject(undefined)).toEqual({ invalid: false });
    expect(parseJsonObject(null)).toEqual({ invalid: false });
  });

  it('parses a JSON object string', () => {
    expect(parseJsonObject('{"token":"abc"}')).toEqual({ value: { token: 'abc' }, invalid: false });
  });

  it('passes an existing object through', () => {
    const value = { token: 'abc' };
    expect(parseJsonObject(value)).toEqual({ value, invalid: false });
  });

  it('rejects malformed JSON and non-object payloads', () => {
    expect(parseJsonObject('{token:abc}')).toEqual({ invalid: true });
    expect(parseJsonObject('[1,2]')).toEqual({ invalid: true });
    expect(parseJsonObject('"text"')).toEqual({ invalid: true });
    expect(parseJsonObject(42)).toEqual({ invalid: true });
  });
});

describe('MicroApp catalog and registry', () => {
  it('lists IFrame and the qiankun sub-app as enabled entries', () => {
    const group = componentCatalog.find((item) => item.key === 'MicroApp');
    expect(group?.items).toEqual([
      { type: 'IFrame', name: 'IFrame' },
      { type: 'QiankunApp', name: '乾坤子应用' },
    ]);
  });

  it('registers both runtime components and their schemas', () => {
    expect(componentRegistry.IFrame).toBeTypeOf('function');
    expect(componentRegistry.QiankunApp).toBeTypeOf('function');
    expect(configRegistry.IFrame).toBeTruthy();
    expect(configRegistry.QiankunApp).toBeTruthy();
  });
});
