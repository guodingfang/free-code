import { describe, expect, it } from 'vitest';
import {
  applyBackgroundImage,
  BACKGROUND_FILL_OPTIONS,
  buildBackgroundImageValue,
  clearBackgroundImage,
  extractBackgroundImageUrl,
  setBackgroundImageUrl,
} from '../../apps/editor/src/utils/backgroundImage';

describe('extractBackgroundImageUrl', () => {
  it('解析物料写入的 url("...")，兼容单引号与无引号', () => {
    expect(extractBackgroundImageUrl('url("/api/materials/asset?key=abc")')).toBe('/api/materials/asset?key=abc');
    expect(extractBackgroundImageUrl("url('/api/materials/asset?key=abc')")).toBe('/api/materials/asset?key=abc');
    expect(extractBackgroundImageUrl('url(/api/materials/asset?key=abc)')).toBe('/api/materials/asset?key=abc');
  });

  it('渐变等非 url 值返回空串', () => {
    expect(extractBackgroundImageUrl('linear-gradient(#fff, #000)')).toBe('');
    expect(extractBackgroundImageUrl(undefined)).toBe('');
  });
});

describe('buildBackgroundImageValue', () => {
  it('给地址加引号并转义引号 / 反斜杠', () => {
    expect(buildBackgroundImageValue('/api/materials/asset?key=abc')).toBe('url("/api/materials/asset?key=abc")');
    expect(buildBackgroundImageValue('a"b\\c')).toBe('url("a\\"b\\\\c")');
  });
});

describe('applyBackgroundImage / clearBackgroundImage', () => {
  it('选图后写背景图并清掉背景色，未设置的填充项补默认值', () => {
    const style: Record<string, any> = {
      backgroundColor: 'var(--background-color)',
      backgroundSize: 'contain',
    };
    applyBackgroundImage(style, '/api/materials/asset?key=abc');
    expect(style.backgroundImage).toBe('url("/api/materials/asset?key=abc")');
    expect('backgroundColor' in style).toBe(false);
    expect(style.backgroundSize).toBe('contain');
    expect(style.backgroundPosition).toBe('center');
    expect(style.backgroundRepeat).toBe('no-repeat');
  });

  it('移除时四个背景图属性一起清掉', () => {
    const style: Record<string, any> = {};
    applyBackgroundImage(style, '/api/materials/asset?key=abc');
    clearBackgroundImage(style);
    expect(style).toEqual({});
  });

  it('手填地址只写背景图，保留已选背景色', () => {
    const style: Record<string, any> = { backgroundColor: 'var(--background-color)' };
    setBackgroundImageUrl(style, '/api/materials/asset?key=abc');
    expect(style.backgroundColor).toBe('var(--background-color)');
    expect(style.backgroundImage).toBe('url("/api/materials/asset?key=abc")');
    expect(style.backgroundPosition).toBe('center');
    expect(style.backgroundRepeat).toBe('no-repeat');
  });
});

describe('BACKGROUND_FILL_OPTIONS', () => {
  it('提供覆盖 / 包含 / 拉伸 / 原始四种填充方式', () => {
    expect(BACKGROUND_FILL_OPTIONS.map((option) => option.value)).toEqual(['cover', 'contain', 'fill', 'auto']);
  });
});
