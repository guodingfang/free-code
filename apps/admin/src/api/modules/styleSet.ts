import type { StyleSet, StyleSetListResult, StyleSetStatus } from '@free-code/types';
import { requestClient } from '@/api/request';
import { toEnabledStatus, toEnabledStatusCode, toStringId } from '../normalize';

export namespace StyleSetApi {
  /**
   * 后端 PgStyleSet（快照 #/components/schemas/PgStyleSet）。三处与域类型 StyleSet 不一样：
   *
   *  1. `id` 是 **integer(int64)** —— 按 README 已知限制 5（Long 会序列化成字符串，未实测）
   *     两种都收，入口一律 `toStringId` 收敛成 string；
   *  2. `status` 是 integer（1 启用 / 0 停用），域类型是 `'enabled' | 'disabled'`；
   *  3. `tokens` 在快照里是裸 `object` —— 实际是「token 名 → CSS 值」，值都是字符串，
   *     所以按 `Record<string, string>` 声明（与域类型一致）。
   */
  export interface PgStyleSet {
    id: number | string;
    code: string;
    name: string;
    description: string;
    status: number;
    tokens: Record<string, string>;
    createdAt: string;
    updatedAt: string;
  }

  /**
   * 列表查询参数（前端契约，不是后端 DTO）：`POST /styleSets/list` **没有请求体** ——
   * keyword / status / page / pageSize 后端一律忽略（见 `getStyleSetListApi`）。
   */
  export interface ListQuery {
    keyword?: string;
    page: number;
    pageSize: number;
    status?: StyleSetStatus | '';
  }

  /** 后端 PgStyleSet 落库用的字段（写方向：`status` 送 integer） */
  export interface CreateDTO {
    code: string;
    name: string;
    description?: string;
    status?: number;
    tokens?: Record<string, string>;
  }

  /** 后端 StyleSetUpdateDTO：只送改动字段（局部更新是前端契约，见 `updateStyleSetApi`） */
  export interface UpdateDTO extends Partial<CreateDTO> {
    id: string;
  }
}

/**
 * 样式集三处差异在本文件（数据入口）收敛：
 * 1. `/styleSets/list` 返回裸数组、无请求体，keyword / status / 分页均被忽略 ——
 *    该接口本就不分页，筛选与客户端分页在入口补齐（分页接口不能这么补）；
 * 2. `status` integer → `'enabled' | 'disabled'`（否则 tag 与筛选都不对）；
 * 3. `id` integer → string，模块详情页靠同类型 `includes` 判勾选。
 */
function toStyleSetItem(styleSet: StyleSetApi.PgStyleSet): StyleSet {
  const rawStatus: unknown = styleSet.status;
  return { ...styleSet, id: toStringId(styleSet.id), status: toEnabledStatus(rawStatus) };
}

/** 样式集列表。接口本身不分页不筛选（见上），在入口补齐。 */
export async function getStyleSetListApi(params: StyleSetApi.ListQuery): Promise<StyleSetListResult> {
  const rows = await requestClient.post<StyleSetApi.PgStyleSet[]>('/styleSets/list');
  if (!Array.isArray(rows)) return { list: [], total: 0 };

  let styleSets = rows.map(toStyleSetItem);
  const keyword = params.keyword?.trim().toLowerCase();
  if (keyword) {
    styleSets = styleSets.filter(
      (styleSet) =>
        styleSet.code.toLowerCase().includes(keyword) || (styleSet.name || '').toLowerCase().includes(keyword),
    );
  }
  if (params.status) styleSets = styleSets.filter((styleSet) => styleSet.status === params.status);

  const total = styleSets.length;
  const page = params.page > 0 ? params.page : 1;
  const pageSize = params.pageSize > 0 ? params.pageSize : 10;
  const start = (page - 1) * pageSize;
  return { list: styleSets.slice(start, start + pageSize), total };
}

export async function getStyleSetDetailApi(id: string): Promise<StyleSet | null> {
  const styleSet = await requestClient.post<StyleSetApi.PgStyleSet | null>('/styleSets/detail', { id });
  return styleSet ? toStyleSetItem(styleSet) : null;
}

export async function createStyleSetApi(data: {
  code: string;
  name: string;
  description?: string;
  status?: StyleSet['status'];
  tokens?: Record<string, string>;
}): Promise<StyleSet> {
  const body: StyleSetApi.CreateDTO = { ...data, status: toEnabledStatusCode(data.status ?? 'enabled') };
  return toStyleSetItem(await requestClient.post<StyleSetApi.PgStyleSet>('/styleSets', body));
}

export async function updateStyleSetApi(
  id: string,
  partial: Partial<Pick<StyleSet, 'code' | 'name' | 'description' | 'status' | 'tokens'>>,
): Promise<StyleSet> {
  const { status, ...rest } = partial;
  const body: Omit<StyleSetApi.UpdateDTO, 'id'> = {
    ...rest,
    ...(status ? { status: toEnabledStatusCode(status) } : {}),
  };
  return toStyleSetItem(await requestClient.post<StyleSetApi.PgStyleSet>('/styleSets/update', { id, ...body }));
}

export async function deleteStyleSetApi(id: string): Promise<void> {
  await requestClient.post('/styleSets/delete', { id });
}
