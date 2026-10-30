import type { StyleSet } from '@free-code/types';
import { requestClient } from '@/api/request';
import { toEnabledStatus, toStringId } from '../normalize';

export namespace StyleSetApi {
  /**
   * 后端 PgStyleSet 与域类型 StyleSet 的差异：`id` 是 integer(int64)，可能序列化成字符串，
   * 入口一律 `toStringId` 收敛；`status` 是 integer（前端 `'enabled' | 'disabled'`）；
   * `tokens` 是裸 object，实际是「token 名 → CSS 值」，按 `Record<string, string>` 声明。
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
 * 全量样式集目录：`/styleSets/list` 无请求体、返回裸数组（不分页不筛选），
 * 编辑器按 id 查表，顺序由调用方按模块 styleSetIds 取。
 */
export async function getStyleSetListApi(): Promise<StyleSet[]> {
  const styleSets = await requestClient.post<StyleSetApi.PgStyleSet[] | null>('/styleSets/list');
  return Array.isArray(styleSets) ? styleSets.map(toStyleSetItem) : [];
}
