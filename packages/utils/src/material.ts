import type { AxiosProgressEvent } from 'axios';
import type { RequestClient } from '@free-code/request';
import type {
  MaterialApi,
  MaterialConfig,
  MaterialListParams,
  MaterialListResult,
  MaterialSpaceVO,
  MaterialTagVO,
  MaterialType,
  MaterialTypeRule,
  MaterialVO,
} from '@free-code/types';
import { toNumber } from './apiNormalize';

export const MATERIAL_TYPES: readonly MaterialType[] = ['image', 'icon', 'json', 'file'];

export const MATERIAL_TYPE_LABELS: Record<MaterialType, string> = {
  image: '图片',
  icon: '图标',
  json: 'JSON',
  file: '文件',
};

const BITMAP_EXTENSIONS = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp'];
const ICON_EXTENSIONS = ['svg', 'ico'];

export function isMaterialType(value: unknown): value is MaterialType {
  return value === 'image' || value === 'icon' || value === 'json' || value === 'file';
}

export function materialExtension(filename: string): string {
  const base = (filename || '').split(/[\\/]/).pop() || '';
  const dot = base.lastIndexOf('.');
  return dot > 0 ? base.slice(dot + 1).toLowerCase() : '';
}

export function isBitmapFile(filename: string, contentType: string): boolean {
  const extension = materialExtension(filename);
  if (BITMAP_EXTENSIONS.includes(extension)) return true;
  return /^image\/(?:png|jpe?g|gif|webp|bmp)$/i.test((contentType || '').split(';')[0].trim());
}

/** 上传前按文件名 / MIME 预判类型；SVG / ICO 归 icon，位图归 image，JSON 归 json，其余 file */
export function inferMaterialType(file: { filename?: string; contentType?: string }): MaterialType {
  const filename = file.filename || '';
  const contentType = (file.contentType || '').split(';')[0].trim().toLowerCase();
  const extension = materialExtension(filename);

  if (extension === 'json' || contentType === 'application/json' || contentType.endsWith('+json')) return 'json';
  if (ICON_EXTENSIONS.includes(extension) || contentType === 'image/svg+xml' || contentType.includes('icon')) {
    return 'icon';
  }
  if (BITMAP_EXTENSIONS.includes(extension) || contentType.startsWith('image/')) return 'image';
  return 'file';
}

export function formatMaterialSize(size: number): string {
  const bytes = Number.isFinite(Number(size)) ? Number(size) : 0;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0).replace(/\.0$/, '')} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace(/\.0$/, '')} MB`;
}

/** 标签归一：trim、去前导 #、去空值、保序去重；数组与逗号分隔字符串都收 */
export function normalizeMaterialTags(raw: unknown): string[] {
  const list = Array.isArray(raw) ? raw : typeof raw === 'string' ? raw.split(',') : [];
  const tags: string[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    if (item === null || item === undefined) continue;
    const tag = String(item).trim().replace(/^#+/, '').trim();
    if (!tag || seen.has(tag)) continue;
    seen.add(tag);
    tags.push(tag);
  }
  return tags;
}

/** 标签校验（后端同规则，提前拦住避免白传）：最多 maxTags 个、单个不超过 maxTagLength 字符 */
export function validateMaterialTags(
  raw: unknown,
  config?: Partial<Pick<MaterialConfig, 'maxTags' | 'maxTagLength'>> | null,
): string | null {
  const tags = normalizeMaterialTags(raw);
  const maxTags = config?.maxTags && config.maxTags > 0 ? config.maxTags : 10;
  const maxTagLength = config?.maxTagLength && config.maxTagLength > 0 ? config.maxTagLength : 20;
  if (tags.length > maxTags) return `标签最多 ${maxTags} 个`;
  const tooLong = tags.find((tag) => tag.length > maxTagLength);
  if (tooLong) return `单个标签不能超过 ${maxTagLength} 个字符`;
  return null;
}

function materialRuleAccepts(rule: MaterialTypeRule, filename: string, contentType: string): boolean {
  const extensions = (rule.extensions || []).map((extension) => String(extension).toLowerCase().replace(/^\./, ''));
  if (extensions.includes('*')) return true;

  const extension = materialExtension(filename);
  if (extension && extensions.includes(extension)) return true;

  const mime = (contentType || '').split(';')[0].trim().toLowerCase();
  if (!mime) return false;
  return (rule.contentTypes || []).some((contentTypeRule) => {
    const normalized = String(contentTypeRule).toLowerCase();
    return normalized === '*' || normalized === mime;
  });
}

export function validateMaterialFile(
  file: Pick<File, 'name' | 'size' | 'type'>,
  config: MaterialConfig | null | undefined,
  type?: MaterialType,
): string | null {
  if (!file || !(file.size > 0)) return '不能上传空文件';
  if (config?.maxBytes && file.size > config.maxBytes) {
    return `文件大小不能超过 ${formatMaterialSize(config.maxBytes)}`;
  }
  if (!config || !type) return null;

  const rule = config.types?.find((item) => item.type === type);
  if (!rule) return `当前未启用「${MATERIAL_TYPE_LABELS[type]}」类型的物料`;
  if (materialRuleAccepts(rule, file.name, file.type)) return null;

  const allowed = (rule.extensions || [])
    .filter((extension) => extension !== '*')
    .map((extension) => `.${extension}`)
    .join(' / ');
  return `「${MATERIAL_TYPE_LABELS[type]}」类型不支持该文件${allowed ? `（支持 ${allowed}）` : ''}`;
}

export function compatibleMaterialTypes(
  filename: string,
  contentType: string,
  config: MaterialConfig | null | undefined,
): MaterialType[] {
  if (!config?.types?.length) return [...MATERIAL_TYPES];
  return MATERIAL_TYPES.filter((type) => {
    const rule = config.types.find((item) => item.type === type);
    return rule ? materialRuleAccepts(rule, filename, contentType) : false;
  });
}

/** 浏览器里读位图宽高；非位图 / 非浏览器环境返回 null，交给后端校验 */
export async function readImageDimensions(file: Blob): Promise<{ width: number; height: number } | null> {
  if (typeof Image === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return null;
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    return await new Promise((resolve) => {
      const image = new Image();
      image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
      image.onerror = () => resolve(null);
      image.src = objectUrl;
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/** 上传前预校验：空文件、体积、类型兼容、JSON 语法、位图像素上限 */
export async function validateMaterialFileDeep(
  file: File,
  config: MaterialConfig | null | undefined,
  type?: MaterialType,
): Promise<string | null> {
  const resolvedType = type ?? inferMaterialType({ filename: file.name, contentType: file.type });
  const baseError = validateMaterialFile(file, config, resolvedType);
  if (baseError) return baseError;

  if (resolvedType === 'json' && typeof file.text === 'function') {
    try {
      JSON.parse(await file.text());
    } catch {
      return 'JSON 文件格式不合法，请检查文件内容';
    }
  }

  if (config && (resolvedType === 'image' || resolvedType === 'icon') && isBitmapFile(file.name, file.type)) {
    const dimensions = await readImageDimensions(file);
    if (dimensions && config.maxPixels > 0 && dimensions.width * dimensions.height > config.maxPixels) {
      return `图片像素总数超过限制（${dimensions.width}×${dimensions.height}，上限 ${config.maxPixels}）`;
    }
  }
  return null;
}

function normalizeDimension(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function normalizeMaterialVO(raw: unknown): MaterialVO {
  const record = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    id: record.id === null || record.id === undefined ? '' : String(record.id),
    name: String(record.name ?? ''),
    type: isMaterialType(record.type) ? record.type : 'file',
    filename: String(record.filename ?? ''),
    contentType: String(record.contentType ?? ''),
    url: String(record.url ?? ''),
    size: toNumber(record.size),
    width: normalizeDimension(record.width),
    height: normalizeDimension(record.height),
    sha256: String(record.sha256 ?? ''),
    uploaderId: record.uploaderId === null || record.uploaderId === undefined ? '' : String(record.uploaderId),
    uploaderName: String(record.uploaderName ?? ''),
    spaceId: record.spaceId === null || record.spaceId === undefined ? '' : String(record.spaceId),
    spaceName: String(record.spaceName ?? ''),
    tags: normalizeMaterialTags(record.tags),
    createdAt: String(record.createdAt ?? ''),
    updatedAt: String(record.updatedAt ?? ''),
  };
}

function normalizeMaterialTypeRule(raw: unknown): MaterialTypeRule | null {
  const record = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  if (!isMaterialType(record.type)) return null;
  return {
    type: record.type,
    contentTypes: Array.isArray(record.contentTypes) ? record.contentTypes.map((item) => String(item)) : [],
    extensions: Array.isArray(record.extensions) ? record.extensions.map((item) => String(item)) : [],
  };
}

export function normalizeMaterialConfig(raw: unknown): MaterialConfig {
  const record = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const enabled =
    record.enabled !== false && record.enabled !== 0 && record.enabled !== '0' && record.enabled !== 'false';
  return {
    enabled,
    maxBytes: toNumber(record.maxBytes),
    maxPixels: toNumber(record.maxPixels),
    maxTags: toNumber(record.maxTags, 10) || 10,
    maxTagLength: toNumber(record.maxTagLength, 20) || 20,
    types: Array.isArray(record.types)
      ? record.types.map(normalizeMaterialTypeRule).filter((rule): rule is MaterialTypeRule => Boolean(rule))
      : [],
  };
}

export function normalizeMaterialSpaceVO(raw: unknown): MaterialSpaceVO {
  const record = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const isDefault =
    record.isDefault === true || record.isDefault === 1 || record.isDefault === '1' || record.isDefault === 'true';
  return {
    id: record.id === null || record.id === undefined ? '' : String(record.id),
    code: String(record.code ?? ''),
    name: String(record.name ?? ''),
    description: record.description === null || record.description === undefined ? null : String(record.description),
    ownerId: record.ownerId === null || record.ownerId === undefined ? '' : String(record.ownerId),
    ownerName: String(record.ownerName ?? ''),
    isDefault,
    sort: toNumber(record.sort),
    materialCount: toNumber(record.materialCount),
    createdAt: String(record.createdAt ?? ''),
    updatedAt: String(record.updatedAt ?? ''),
  };
}

export function normalizeMaterialTagVO(raw: unknown): MaterialTagVO {
  const record = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    tag: normalizeMaterialTags(record.tag)[0] ?? '',
    count: toNumber(record.count),
  };
}

/** 物料域接口工厂；各端传入自己的 requestClient（已装平台拦截器，响应已解包到 data） */
export function createMaterialApi(client: RequestClient): MaterialApi {
  return {
    async list(params: MaterialListParams): Promise<MaterialListResult> {
      const body: Record<string, unknown> = { page: params.page, pageSize: params.pageSize };
      const keyword = params.keyword?.trim();
      if (keyword) body.keyword = keyword;
      if (params.type) body.type = params.type;
      const spaceId = params.spaceId?.trim();
      if (spaceId) body.spaceId = spaceId;
      const tags = normalizeMaterialTags(params.tags);
      if (tags.length) body.tags = tags;
      const wire = await client.post<unknown>('/materials/list', body);
      const record = (wire && typeof wire === 'object' ? wire : {}) as Record<string, unknown>;
      const list = Array.isArray(record.list) ? record.list.map(normalizeMaterialVO) : [];
      return { list, total: toNumber(record.total) };
    },
    async config(): Promise<MaterialConfig> {
      return normalizeMaterialConfig(await client.get<unknown>('/materials/config'));
    },
    async upload(input, options) {
      const raw = await client.upload<unknown>(
        '/materials/upload',
        {
          file: input.file,
          name: input.name,
          type: input.type,
          spaceId: input.spaceId?.trim() || undefined,
          tags: normalizeMaterialTags(input.tags),
        },
        {
          timeout: 120_000,
          onUploadProgress: (event: AxiosProgressEvent) => {
            const total = event.total ?? 0;
            options?.onProgress?.(total > 0 ? Math.min(100, Math.round(((event.loaded ?? 0) / total) * 100)) : 0);
          },
        },
      );
      return normalizeMaterialVO(raw);
    },
    async detail(id: string): Promise<MaterialVO | null> {
      const raw = await client.get<unknown>('/materials/detail', { params: { id } });
      return raw ? normalizeMaterialVO(raw) : null;
    },
    async update(input) {
      const payload: Record<string, unknown> = { id: input.id };
      if (input.name !== undefined) payload.name = input.name;
      if (input.type !== undefined) payload.type = input.type;
      if (input.tags !== undefined) payload.tags = normalizeMaterialTags(input.tags);
      const spaceId = input.spaceId?.trim();
      if (spaceId) payload.spaceId = spaceId;
      const raw = await client.post<unknown>('/materials/update', payload);
      return normalizeMaterialVO(raw);
    },
    async remove(id: string): Promise<void> {
      await client.post('/materials/delete', { id });
    },
    async spaces(params = {}): Promise<MaterialSpaceVO[]> {
      const keyword = params.keyword?.trim();
      const raw = await client.post<unknown>('/materials/spaces/list', keyword ? { keyword } : {});
      return Array.isArray(raw) ? raw.map(normalizeMaterialSpaceVO) : [];
    },
    async createSpace(input) {
      const payload: Record<string, unknown> = { name: input.name.trim() };
      const code = input.code?.trim();
      if (code) payload.code = code;
      if (input.description !== undefined) payload.description = input.description.trim();
      if (input.sort !== undefined) payload.sort = input.sort;
      const raw = await client.post<unknown>('/materials/spaces/create', payload);
      return normalizeMaterialSpaceVO(raw);
    },
    async spaceDetail(id: string): Promise<MaterialSpaceVO | null> {
      const raw = await client.get<unknown>('/materials/spaces/detail', { params: { id } });
      return raw ? normalizeMaterialSpaceVO(raw) : null;
    },
    async updateSpace(input) {
      const payload: Record<string, unknown> = { id: input.id };
      if (input.name !== undefined) payload.name = input.name.trim();
      const code = input.code?.trim();
      if (code) payload.code = code;
      if (input.description !== undefined) payload.description = input.description.trim();
      if (input.sort !== undefined) payload.sort = input.sort;
      const raw = await client.post<unknown>('/materials/spaces/update', payload);
      return normalizeMaterialSpaceVO(raw);
    },
    async deleteSpace(id: string): Promise<void> {
      await client.post('/materials/spaces/delete', { id });
    },
    async tags(spaceId?: string): Promise<MaterialTagVO[]> {
      const trimmed = spaceId?.trim();
      const raw = await client.get<unknown>('/materials/tags', trimmed ? { params: { spaceId: trimmed } } : undefined);
      return Array.isArray(raw) ? raw.map(normalizeMaterialTagVO).filter((item) => Boolean(item.tag)) : [];
    },
  };
}

/**
 * 页面里的物料地址是相对低代码平台的 `/api/materials/...`。
 * 子应用挂在业务基座里时，页面文档源是基座，相对地址会落到基座网关；渲染前按平台 API 地址补绝对前缀。
 */
export function resolveMaterialAssetUrls<T>(value: T, apiBaseURL?: string | null): T {
  const base = String(apiBaseURL ?? '')
    .trim()
    .replace(/\/+$/, '');
  if (!base) return value;
  const target = `${base}/materials/`;
  const rewrite = (text: string): string =>
    text.includes('/api/materials/')
      ? text.replace(/(^|[^:\w/])\/api\/materials\//g, (_match, prefix: string) => `${prefix}${target}`)
      : text;
  const walk = (input: unknown): unknown => {
    if (typeof input === 'string') return rewrite(input);
    if (Array.isArray(input)) return input.map(walk);
    if (input && typeof input === 'object') {
      const output: Record<string, unknown> = {};
      Object.entries(input as Record<string, unknown>).forEach(([key, item]) => {
        output[key] = walk(item);
      });
      return output;
    }
    return input;
  };
  return walk(value) as T;
}
