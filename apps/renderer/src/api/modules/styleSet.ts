import type { StyleSet } from '@free-code/types';
import { requestClient } from '@/api/request';
import { toEnabledStatus, toStringId } from '../normalize';

export namespace StyleSetApi {
  /** id/status 是 integer；tokens 是裸 object（token 名 → CSS 字符串值） */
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

function toStyleSetItem(styleSet: StyleSetApi.PgStyleSet): StyleSet {
  const rawStatus: unknown = styleSet.status;
  return { ...styleSet, id: toStringId(styleSet.id), status: toEnabledStatus(rawStatus) };
}

/**
 * 保持输入顺序逐条取（后者覆盖合并 token）；单个 id 不存在（如已软删）静默跳过，
 * 传输层错误照旧抛出。
 */
export async function getStyleSetsApi(ids: string[]): Promise<StyleSet[]> {
  const styleSets: StyleSet[] = [];
  for (const id of ids) {
    const styleSet = await requestClient.post<StyleSetApi.PgStyleSet | null>('/styleSets/detail', { id });
    if (styleSet) styleSets.push(toStyleSetItem(styleSet));
  }
  return styleSets;
}
