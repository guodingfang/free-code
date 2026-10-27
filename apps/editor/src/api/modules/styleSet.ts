import type { StyleSet } from '@free-code/types';
import { requestClient } from '@/api/request';
import { toEnabledStatus, toStringId } from '../normalize';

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
}

/** PgStyleSet → 域类型 StyleSet：id 收成 string、status 收成 'enabled' | 'disabled'（聚合接口也复用） */
export function toStyleSetItem(styleSet: StyleSetApi.PgStyleSet): StyleSet {
  const rawStatus: unknown = styleSet.status;
  return { ...styleSet, id: toStringId(styleSet.id), status: toEnabledStatus(rawStatus) };
}

/**
 * 全量样式集目录。
 *
 * `POST /styleSets/list` **没有请求体**，返回**裸数组** `PgStyleSet[]`（不分页、不筛选，
 * 与 `apps/admin/src/api/modules/styleSet.ts` 同一口径）。编辑器里要的只是「按 id 查表」，
 * 所以不在这里做筛选 —— 调用方按模块 `styleSetIds` 的顺序取，缺失的跳过。
 *
 * 之前是「模块详情 → styleSetIds → 逐个 /styleSets/detail」，N 个样式集就是 N 次请求；
 * 这里 1 次拿全，模块详情也就不用为了拿 styleSetIds 再请求一遍。
 */
export async function getStyleSetListApi(): Promise<StyleSet[]> {
  const styleSets = await requestClient.post<StyleSetApi.PgStyleSet[] | null>('/styleSets/list');
  return Array.isArray(styleSets) ? styleSets.map(toStyleSetItem) : [];
}
