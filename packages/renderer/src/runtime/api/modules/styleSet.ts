import type { StyleSet } from '@free-code/types';
import { rendererRequestClient } from '../../request';
import { toEnabledStatus, toStringId } from '../../normalize';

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
 * 按传入顺序取样式集：先拉一次全量目录，再按 id 挑。
 *
 * 不能逐个 `/styleSets/detail`：样式集可能在管理端被删除，而模块 / 页面里残留的
 * styleSetIds 仍带着旧 id —— detail 对不存在的 id 返回业务失败（HTTP 200 + 非零 code），
 * 错误提示拦截器会先弹一条「不存在」，页面运行时不该为一个已删除的样式集报错。
 * 目录里没有的 id 直接跳过（等价于该样式集不参与合并），顺序仍由调用方决定；
 * 顺带把 N 次往返收成 1 次（与编辑器 `getStyleSetListApi` 同一口径）。
 */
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
