import type { StyleSet } from '@free-code/types';
import { requestClient } from '@/api/request';
import { toEnabledStatus, toStringId } from '../normalize';

export namespace StyleSetApi {
  /**
   * PgStyleSet：id 是 int64（可能序列化成字符串），入口统一 toStringId；status 转枚举，tokens 是 Record。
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
 * 全量样式集目录：`/styleSets/list` 返回裸数组，不分页不筛选。
 */
export async function getStyleSetListApi(): Promise<StyleSet[]> {
  const styleSets = await requestClient.post<StyleSetApi.PgStyleSet[] | null>('/styleSets/list');
  return Array.isArray(styleSets) ? styleSets.map(toStyleSetItem) : [];
}
