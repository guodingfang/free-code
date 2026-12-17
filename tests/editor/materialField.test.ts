import { describe, expect, it } from 'vitest';
import { materialFieldKind } from '../../apps/editor/src/utils/materialField';
import FullscreenButtonSchema from '../../packages/components/src/Functional/FullscreenButton/Schema';

const item = (overrides: Record<string, any>) =>
  ({ type: 'Input', key: 'key', label: 'label', name: 'src', ...overrides }) as any;

describe('materialFieldKind', () => {
  it('按字段名识别 URL 语义字段', () => {
    expect(materialFieldKind(item({ name: 'src' }))).toBe('image');
    expect(materialFieldKind(item({ name: 'icon' }))).toBe('icon');
    expect(materialFieldKind(item({ name: 'image' }))).toBe('image');
    expect(materialFieldKind(item({ name: 'backgroundImage' }))).toBe('image');
    expect(materialFieldKind(item({ name: ['formItem', 'icon'] }))).toBe('icon');
    expect(materialFieldKind(item({ name: 'mapUrl' }))).toBe('json');
  });

  it('尺寸等非 URL 字段与 iframe url 不识别', () => {
    expect(materialFieldKind(item({ name: 'iconSize' }))).toBeNull();
    expect(materialFieldKind(item({ name: 'imageSize' }))).toBeNull();
    expect(materialFieldKind(item({ name: 'url' }))).toBeNull();
    expect(materialFieldKind(item({ type: 'InputNumber', name: 'src' }))).toBeNull();
  });

  it('显式 material 优先，false 关闭选择器', () => {
    expect(materialFieldKind(item({ name: 'icon', material: 'image' }))).toBe('image');
    expect(materialFieldKind(item({ name: 'icon', material: 'any' }))).toBe('any');
    expect(materialFieldKind(item({ name: 'icon', material: false }))).toBeNull();
  });

  it('全屏按钮的图标图片字段走物料选择器', () => {
    const iconAttr = (FullscreenButtonSchema.attrs as any[]).find((attr) => attr.name === 'iconImage');
    expect(iconAttr?.type).toBe('Input');
    expect(materialFieldKind(iconAttr)).toBe('any');
  });
});
