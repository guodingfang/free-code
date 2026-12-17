import { describe, expect, it, vi } from 'vitest';
import type { MaterialConfig, MaterialTypeRule } from '../../packages/types/src/material';
import {
  compatibleMaterialTypes,
  createMaterialApi,
  formatMaterialSize,
  inferMaterialType,
  isBitmapFile,
  normalizeMaterialConfig,
  normalizeMaterialSpaceVO,
  normalizeMaterialTagVO,
  normalizeMaterialTags,
  normalizeMaterialVO,
  validateMaterialFile,
  validateMaterialFileDeep,
  validateMaterialTags,
} from '../../packages/utils/src/material';

const imageRule: MaterialTypeRule = {
  type: 'image',
  contentTypes: ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/bmp'],
  extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp'],
};
const iconRule: MaterialTypeRule = {
  type: 'icon',
  contentTypes: [...imageRule.contentTypes, 'image/svg+xml', 'image/x-icon'],
  extensions: [...imageRule.extensions, 'svg', 'ico'],
};
const jsonRule: MaterialTypeRule = {
  type: 'json',
  contentTypes: ['application/json'],
  extensions: ['json'],
};
const fileRule: MaterialTypeRule = {
  type: 'file',
  contentTypes: ['application/octet-stream'],
  extensions: ['*'],
};
const config: MaterialConfig = {
  enabled: true,
  maxBytes: 10 * 1024 * 1024,
  maxPixels: 40_000_000,
  maxTags: 10,
  maxTagLength: 20,
  types: [imageRule, iconRule, jsonRule, fileRule],
};

const png = { name: 'logo.png', size: 1024, type: 'image/png' };
const svg = { name: 'icon.svg', size: 512, type: 'image/svg+xml' };
const pdf = { name: 'report.pdf', size: 2048, type: 'application/pdf' };

describe('inferMaterialType', () => {
  it('按扩展名识别位图 / SVG / JSON / 通用文件', () => {
    expect(inferMaterialType({ filename: 'logo.PNG' })).toBe('image');
    expect(inferMaterialType({ filename: 'icon.svg' })).toBe('icon');
    expect(inferMaterialType({ filename: 'favicon.ico' })).toBe('icon');
    expect(inferMaterialType({ filename: 'data.json' })).toBe('json');
    expect(inferMaterialType({ filename: 'report.pdf' })).toBe('file');
  });

  it('扩展名缺失时回退到 Content-Type', () => {
    expect(inferMaterialType({ contentType: 'image/svg+xml' })).toBe('icon');
    expect(inferMaterialType({ contentType: 'application/json' })).toBe('json');
    expect(inferMaterialType({ contentType: 'image/png' })).toBe('image');
    expect(inferMaterialType({ contentType: 'application/pdf' })).toBe('file');
  });
});

describe('validateMaterialFile', () => {
  it('拦截空文件与超过体积上限的文件', () => {
    expect(validateMaterialFile({ name: 'a.png', size: 0, type: 'image/png' }, config, 'image')).toContain('空文件');
    expect(
      validateMaterialFile({ name: 'huge.png', size: config.maxBytes + 1, type: 'image/png' }, config, 'image'),
    ).toContain('不能超过');
  });

  it('类型必须与文件内容兼容', () => {
    expect(validateMaterialFile(png, config, 'image')).toBeNull();
    expect(validateMaterialFile(png, config, 'icon')).toBeNull();
    expect(validateMaterialFile(png, config, 'json')).toContain('JSON');
    expect(validateMaterialFile(svg, config, 'image')).toContain('图片');
    expect(validateMaterialFile(svg, config, 'icon')).toBeNull();
    expect(validateMaterialFile(pdf, config, 'file')).toBeNull();
  });

  it('无配置时只做不依赖配置的基础校验', () => {
    expect(validateMaterialFile(png, null, 'image')).toBeNull();
    expect(validateMaterialFile({ name: 'a.png', size: 0, type: 'image/png' }, null, 'image')).toContain('空文件');
  });
});

describe('compatibleMaterialTypes', () => {
  it('按内容列出可切换的类型', () => {
    expect(compatibleMaterialTypes('logo.png', 'image/png', config)).toEqual(['image', 'icon', 'file']);
    expect(compatibleMaterialTypes('icon.svg', 'image/svg+xml', config)).toEqual(['icon', 'file']);
    expect(compatibleMaterialTypes('data.json', 'application/json', config)).toEqual(['json', 'file']);
    expect(compatibleMaterialTypes('report.pdf', 'application/pdf', config)).toEqual(['file']);
  });

  it('无配置时退回全部类型', () => {
    expect(compatibleMaterialTypes('logo.png', 'image/png', null)).toEqual(['image', 'icon', 'json', 'file']);
  });
});

describe('formatMaterialSize', () => {
  it('按 B / KB / MB 展示并去掉多余的 .0', () => {
    expect(formatMaterialSize(0)).toBe('0 B');
    expect(formatMaterialSize(1024)).toBe('1 KB');
    expect(formatMaterialSize(1536)).toBe('1.5 KB');
    expect(formatMaterialSize(900 * 1024)).toBe('900 KB');
    expect(formatMaterialSize(10 * 1024 * 1024)).toBe('10 MB');
  });
});

describe('isBitmapFile', () => {
  it('SVG / ICO 不算位图', () => {
    expect(isBitmapFile('logo.png', 'image/png')).toBe(true);
    expect(isBitmapFile('icon.svg', 'image/svg+xml')).toBe(false);
    expect(isBitmapFile('doc.pdf', 'application/pdf')).toBe(false);
  });
});

describe('normalizeMaterialTags / validateMaterialTags', () => {
  it('trim、去前导 #、忽略空值并保序去重', () => {
    expect(normalizeMaterialTags(['新能源', '#深色', '新能源', '  ', '#'])).toEqual(['新能源', '深色']);
    expect(normalizeMaterialTags('a, #b , a')).toEqual(['a', 'b']);
    expect(normalizeMaterialTags(undefined)).toEqual([]);
  });

  it('按配置限制标签数量与单标签长度', () => {
    const many = Array.from({ length: 11 }, (_, index) => `tag${index}`);
    expect(validateMaterialTags(many, config)).toContain('最多 10 个');
    expect(validateMaterialTags(['x'.repeat(21)], config)).toContain('不能超过 20');
    expect(validateMaterialTags(['#深色'], config)).toBeNull();
    expect(validateMaterialTags([], config)).toBeNull();
  });
});

describe('normalizeMaterialVO / normalizeMaterialConfig', () => {
  it('字符串化 id，补齐 null 维度与默认类型', () => {
    const material = normalizeMaterialVO({
      id: 123,
      name: 'logo',
      type: 'unknown',
      size: '12345',
      width: null,
      uploaderId: 9,
      url: '/api/materials/asset?key=abc',
    });
    expect(material).toMatchObject({
      id: '123',
      type: 'file',
      size: 12345,
      width: null,
      height: null,
      uploaderId: '9',
      url: '/api/materials/asset?key=abc',
      spaceId: '',
      tags: [],
    });
  });

  it('enabled=false / 0 / "0" 都按关闭处理，数值字段统一成 number', () => {
    expect(
      normalizeMaterialConfig({
        enabled: 0,
        maxBytes: '10485760',
        maxPixels: 40000000,
        types: [imageRule, { type: 'bad', extensions: [] }],
      }),
    ).toEqual({
      enabled: false,
      maxBytes: 10485760,
      maxPixels: 40000000,
      maxTags: 10,
      maxTagLength: 20,
      types: [imageRule],
    });
  });
});

describe('normalizeMaterialSpaceVO / normalizeMaterialTagVO', () => {
  it('空间 id / ownerId 字符串化，isDefault 认 boolean / 0-1 / 字符串', () => {
    expect(
      normalizeMaterialSpaceVO({
        id: 12,
        code: 'default',
        name: '默认空间',
        description: null,
        ownerId: 0,
        ownerName: 'system',
        isDefault: 'true',
        sort: '1',
        materialCount: '5',
      }),
    ).toMatchObject({
      id: '12',
      ownerId: '0',
      isDefault: true,
      sort: 1,
      materialCount: 5,
      description: null,
    });
    expect(normalizeMaterialSpaceVO({ isDefault: 0 }).isDefault).toBe(false);
  });

  it('标签聚合项收敛成 tag + number', () => {
    expect(normalizeMaterialTagVO({ tag: '#新能源', count: '3' })).toEqual({ tag: '新能源', count: 3 });
  });
});

describe('validateMaterialFileDeep', () => {
  it('拒绝内容非法的 JSON 文件', async () => {
    const invalid = new File(['{'], 'bad.json', { type: 'application/json' });
    expect(await validateMaterialFileDeep(invalid, config, 'json')).toContain('JSON 文件格式不合法');

    const valid = new File(['{"a":1}'], 'ok.json', { type: 'application/json' });
    expect(await validateMaterialFileDeep(valid, config, 'json')).toBeNull();
  });
});

describe('createMaterialApi', () => {
  it('列表请求剔除空关键词，并收敛响应', async () => {
    const post = vi.fn();
    const get = vi.fn();
    const upload = vi.fn();
    const api = createMaterialApi({ post, get, upload } as any);

    post.mockResolvedValueOnce({
      list: [{ id: 1, name: 'logo', type: 'image', url: '/api/materials/asset?key=x', size: '12' }],
      total: '3',
    });
    const result = await api.list({
      page: 2,
      pageSize: 24,
      keyword: ' logo ',
      type: 'image',
      spaceId: ' s1 ',
      tags: ['#新能源', '深色', '新能源'],
    });
    expect(post).toHaveBeenCalledWith('/materials/list', {
      page: 2,
      pageSize: 24,
      keyword: 'logo',
      type: 'image',
      spaceId: 's1',
      tags: ['新能源', '深色'],
    });
    expect(result.total).toBe(3);
    expect(result.list[0]).toMatchObject({ id: '1', size: 12, width: null });

    get.mockResolvedValueOnce({ enabled: false, maxBytes: 10, maxPixels: 20, types: [] });
    expect(await api.config()).toMatchObject({ enabled: false, maxBytes: 10, maxPixels: 20 });
  });

  it('上传走 multipart 字段并返回归一后的物料', async () => {
    const upload = vi.fn();
    const api = createMaterialApi({ post: vi.fn(), get: vi.fn(), upload } as any);
    const file = new File(['hello'], 'a.png', { type: 'image/png' });
    upload.mockResolvedValueOnce({
      id: '9',
      name: 'A',
      type: 'image',
      url: '/api/materials/asset?key=abc',
      size: 5,
    });

    const material = await api.upload({
      file,
      name: 'A',
      type: 'image',
      spaceId: ' s1 ',
      tags: ['新能源', '#深色'],
    });
    expect(upload).toHaveBeenCalledWith(
      '/materials/upload',
      { file, name: 'A', type: 'image', spaceId: 's1', tags: ['新能源', '深色'] },
      expect.objectContaining({ timeout: 120_000 }),
    );
    expect(material).toMatchObject({ id: '9', name: 'A', type: 'image', size: 5 });
  });

  it('更新是部分更新：只发送传入的字段，tags 归一', async () => {
    const post = vi.fn();
    const api = createMaterialApi({ post, get: vi.fn(), upload: vi.fn() } as any);
    post.mockResolvedValue({ id: '1', name: 'N', type: 'image', tags: ['a'] });

    await api.update({ id: '1', name: 'N', tags: ['#a', 'a'], spaceId: 's1' });
    expect(post).toHaveBeenCalledWith('/materials/update', {
      id: '1',
      name: 'N',
      tags: ['a'],
      spaceId: 's1',
    });

    await api.update({ id: '1', tags: [] });
    expect(post).toHaveBeenLastCalledWith('/materials/update', { id: '1', tags: [] });
  });

  it('空间列表 / 创建 / 更新 / 删除与标签聚合走对应接口', async () => {
    const post = vi.fn();
    const get = vi.fn();
    const api = createMaterialApi({ post, get, upload: vi.fn() } as any);

    post.mockResolvedValueOnce([{ id: 1, code: 'default', name: '默认空间', isDefault: true, materialCount: 2 }]);
    expect(await api.spaces({ keyword: ' 默认 ' })).toMatchObject([{ id: '1', name: '默认空间' }]);
    expect(post).toHaveBeenLastCalledWith('/materials/spaces/list', { keyword: '默认' });

    post.mockResolvedValueOnce({ id: '2', code: 'new-energy', name: '新能源', ownerId: 9 });
    await api.createSpace({ name: '新能源', code: 'new-energy', description: '项目素材', sort: 1 });
    expect(post).toHaveBeenLastCalledWith('/materials/spaces/create', {
      name: '新能源',
      code: 'new-energy',
      description: '项目素材',
      sort: 1,
    });

    post.mockResolvedValueOnce({ id: '2', name: '新能源2' });
    await api.updateSpace({ id: '2', name: '新能源2', description: '' });
    expect(post).toHaveBeenLastCalledWith('/materials/spaces/update', {
      id: '2',
      name: '新能源2',
      description: '',
    });

    post.mockResolvedValueOnce(undefined);
    await api.deleteSpace('2');
    expect(post).toHaveBeenLastCalledWith('/materials/spaces/delete', { id: '2' });

    get.mockResolvedValueOnce([
      { tag: '新能源', count: 5 },
      { tag: '', count: 1 },
    ]);
    expect(await api.tags(' s1 ')).toEqual([{ tag: '新能源', count: 5 }]);
    expect(get).toHaveBeenLastCalledWith('/materials/tags', { params: { spaceId: 's1' } });
  });
});
