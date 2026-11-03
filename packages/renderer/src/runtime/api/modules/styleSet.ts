import type { StyleSet } from '@free-code/types';
import { rendererRequestClient } from '../request';
import { toEnabledStatus, toStringId } from '../normalize';

export namespace StyleSetApi {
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

export function toStyleSetItem(styleSet: StyleSetApi.PgStyleSet): StyleSet {
  const rawStatus: unknown = styleSet.status;
  return { ...styleSet, id: toStringId(styleSet.id), status: toEnabledStatus(rawStatus) };
}

export async function getStyleSetsApi(ids: string[]): Promise<StyleSet[]> {
  if (!ids.length) return [];
  const catalog = await rendererRequestClient.post<StyleSetApi.PgStyleSet[] | null>('/styleSets/list');
  const styleSetById = new Map<string, StyleSet>();
  for (const styleSet of Array.isArray(catalog) ? catalog : []) {
    const item = toStyleSetItem(styleSet);
    styleSetById.set(item.id, item);
  }
  return ids.map((id) => styleSetById.get(String(id))).filter((item): item is StyleSet => Boolean(item));
}
