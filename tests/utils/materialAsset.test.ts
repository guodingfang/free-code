import { describe, expect, it } from 'vitest';
import { resolveMaterialAssetUrls } from '../../packages/utils/src/material';

describe('resolveMaterialAssetUrls', () => {
  const base = 'http://192.168.9.123:9542/api';

  it('把相对物料地址补成平台 API 的绝对地址', () => {
    expect(resolveMaterialAssetUrls('/api/materials/asset?key=abc', base)).toBe(
      'http://192.168.9.123:9542/api/materials/asset?key=abc',
    );
    expect(resolveMaterialAssetUrls('url("/api/materials/asset?key=abc")', base)).toBe(
      'url("http://192.168.9.123:9542/api/materials/asset?key=abc")',
    );
    expect(resolveMaterialAssetUrls('url(/api/materials/asset?key=abc)', base)).toBe(
      'url(http://192.168.9.123:9542/api/materials/asset?key=abc)',
    );
  });

  it('已绝对或带协议前缀的物料地址不重复改写', () => {
    expect(resolveMaterialAssetUrls('http://host/api/materials/asset?key=abc', base)).toBe(
      'http://host/api/materials/asset?key=abc',
    );
    expect(resolveMaterialAssetUrls('image:///api/materials/asset?key=abc', base)).toBe(
      'image:///api/materials/asset?key=abc',
    );
    expect(resolveMaterialAssetUrls('//host/api/materials/asset?key=abc', base)).toBe(
      '//host/api/materials/asset?key=abc',
    );
  });

  it('递归处理对象与数组，非字符串与非物料地址保持原样', () => {
    const input = {
      src: '/api/materials/asset?key=a',
      darkSrc: '/api/materials/asset?key=b',
      nested: [{ style: { backgroundImage: 'url("/api/materials/asset?key=c")' } }],
      count: 3,
      other: '/api/newEnergyShaanxi/neHomePage/clearDate',
    };
    expect(resolveMaterialAssetUrls(input, base)).toEqual({
      src: 'http://192.168.9.123:9542/api/materials/asset?key=a',
      darkSrc: 'http://192.168.9.123:9542/api/materials/asset?key=b',
      nested: [{ style: { backgroundImage: 'url("http://192.168.9.123:9542/api/materials/asset?key=c")' } }],
      count: 3,
      other: '/api/newEnergyShaanxi/neHomePage/clearDate',
    });
  });

  it('没有平台 API 基址时原样返回', () => {
    expect(resolveMaterialAssetUrls('/api/materials/asset?key=abc', '')).toBe('/api/materials/asset?key=abc');
    expect(resolveMaterialAssetUrls('/api/materials/asset?key=abc', null)).toBe('/api/materials/asset?key=abc');
  });
});
