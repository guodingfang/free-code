import type { StyleSet } from '@free-code/types';
import { requestClient } from '@/api/request';
import { toEnabledStatus, toStringId } from '../normalize';

export namespace StyleSetApi {
  /**
   * 后端 PgStyleSet（快照 #/components/schemas/PgStyleSet）。三处与域类型 StyleSet 不一样：
   * `id` 是 **integer**、`status` 是 **integer**（域类型是 `'enabled' | 'disabled'`）、
   * `tokens` 是裸 `object`（实际是「token 名 → CSS 值」，值都是字符串）。
   * 与 `apps/editor/src/api/modules/styleSet.ts` 同一份快照。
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

/** PgStyleSet → 域类型 StyleSet：id / status 在入口收敛 */
function toStyleSetItem(styleSet: StyleSetApi.PgStyleSet): StyleSet {
  const rawStatus: unknown = styleSet.status;
  return { ...styleSet, id: toStringId(styleSet.id), status: toEnabledStatus(rawStatus) };
}

/**
 * 按 id 顺序逐条取样式集，返回 `StyleSet[]`（保持输入顺序，供后者覆盖合并 token）。
 * 对齐 docs §4.8：样式集详情走 POST /styleSets/detail，body { id }。
 *
 * 「单个 id 不存在（如已被软删）时静默跳过」这条**忠实保留**（今天用非零 code 表达）：
 * 拿到东西才 push。业务层「id 不存在」是安静的，而**传输层错误照旧抛出**由调用方收 ——
 * 两种失败的分野与今天完全一致，不会因为「求稳」把传输故障也吞成静默。
 */
export async function getStyleSetsApi(ids: string[]): Promise<StyleSet[]> {
  const styleSets: StyleSet[] = [];
  for (const id of ids) {
    const styleSet = await requestClient.post<StyleSetApi.PgStyleSet | null>('/styleSets/detail', { id });
    if (styleSet) styleSets.push(toStyleSetItem(styleSet));
  }
  return styleSets;
}
