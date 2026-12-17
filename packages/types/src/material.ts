export type MaterialType = 'image' | 'icon' | 'json' | 'file';

export interface MaterialVO {
  /** 雪花 ID，后端按字符串下发 */
  id: string;
  name: string;
  type: MaterialType;
  filename: string;
  contentType: string;
  /** 写进组件的稳定地址：/api/materials/asset?key=...（配置 public-base-url 时为绝对地址） */
  url: string;
  size: number;
  width: number | null;
  height: number | null;
  sha256: string;
  uploaderId: string;
  uploaderName: string;
  spaceId: string;
  spaceName: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface MaterialListParams {
  page: number;
  pageSize: number;
  keyword?: string;
  type?: MaterialType;
  spaceId?: string;
  /** AND 语义：物料必须同时包含每一个标签 */
  tags?: string[];
}

export interface MaterialListResult {
  list: MaterialVO[];
  total: number;
}

export interface MaterialTypeRule {
  type: MaterialType;
  contentTypes: string[];
  /** `*` 表示不限扩展名（file 类型） */
  extensions: string[];
}

export interface MaterialConfig {
  enabled: boolean;
  maxBytes: number;
  maxPixels: number;
  maxTags: number;
  maxTagLength: number;
  types: MaterialTypeRule[];
}

export interface MaterialUploadInput {
  file: File;
  name?: string;
  type?: MaterialType;
  spaceId?: string;
  tags?: string[];
}

export interface MaterialUploadOptions {
  onProgress?: (percent: number) => void;
}

export interface MaterialUpdateInput {
  id: string;
  name?: string;
  type?: MaterialType;
  /** 传 `[]` 清空标签；不传不修改 */
  tags?: string[];
  spaceId?: string;
}

export interface MaterialSpaceVO {
  id: string;
  code: string;
  name: string;
  description: string | null;
  ownerId: string;
  ownerName: string;
  isDefault: boolean;
  sort: number;
  materialCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface MaterialSpaceListParams {
  keyword?: string;
}

export interface MaterialSpaceCreateInput {
  name: string;
  code?: string;
  description?: string;
  sort?: number;
}

export interface MaterialSpaceUpdateInput {
  id: string;
  name?: string;
  code?: string;
  description?: string;
  sort?: number;
}

export interface MaterialTagVO {
  tag: string;
  count: number;
}

export interface MaterialApi {
  list(params: MaterialListParams): Promise<MaterialListResult>;
  config(): Promise<MaterialConfig>;
  upload(input: MaterialUploadInput, options?: MaterialUploadOptions): Promise<MaterialVO>;
  detail(id: string): Promise<MaterialVO | null>;
  update(input: MaterialUpdateInput): Promise<MaterialVO>;
  remove(id: string): Promise<void>;
  spaces(params?: MaterialSpaceListParams): Promise<MaterialSpaceVO[]>;
  createSpace(input: MaterialSpaceCreateInput): Promise<MaterialSpaceVO>;
  spaceDetail(id: string): Promise<MaterialSpaceVO | null>;
  updateSpace(input: MaterialSpaceUpdateInput): Promise<MaterialSpaceVO>;
  deleteSpace(id: string): Promise<void>;
  tags(spaceId?: string): Promise<MaterialTagVO[]>;
}
