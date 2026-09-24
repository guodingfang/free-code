import type { ApiResponse, ModuleItem, StyleSet } from '@free-code/types';
import { get, post } from './request';
import { toEnabledStatus, toStringId } from './normalize';

/**
 * 按模块取样式集：`POST /styleSets/list` **没有请求体**（`moduleId` 后端收不到也认不到），
 * 所以路径是「模块详情 → styleSetIds → 逐个取 detail」，与 `apps/renderer/src/api/styleSet.ts` 同一写法。
 *
 * 两条注意事项：
 *  1. 模块详情是 `GET /modules/detail?id=`（注意是 GET + query，不是 POST body）。
 *  2. 单个 id 不存在（如已被软删）时静默跳过 —— 一个坏 id 不该让整个选择器空掉。
 */

function normalizeStyleSet(styleSet: StyleSet): StyleSet {
  const rawStatus: unknown = (styleSet as { status?: unknown }).status;
  return { ...styleSet, id: toStringId(styleSet.id), status: toEnabledStatus(rawStatus) };
}

/** 获取模块关联的样式集列表（保持 styleSetIds 顺序，供后者覆盖合并 token） */
export async function getStyleSetsByModule(moduleId: string): Promise<ApiResponse<StyleSet[]>> {
  const moduleResponse = await get<ModuleItem>('/modules/detail', { id: moduleId });
  if (moduleResponse.code !== 0 || !moduleResponse.data) return { code: 0, data: [], message: '' };
  const styleSetIds = Array.isArray(moduleResponse.data.styleSetIds) ? moduleResponse.data.styleSetIds : [];

  const data: StyleSet[] = [];
  for (const styleSetId of styleSetIds) {
    const response = await post<StyleSet | null>('/styleSets/detail', { id: styleSetId });
    if (response.code === 0 && response.data) data.push(normalizeStyleSet(response.data));
  }
  return { code: 0, data, message: '' };
}

/** 获取单个样式集详情 */
export async function getStyleSet(id: string): Promise<ApiResponse<StyleSet>> {
  const response = await post<StyleSet>('/styleSets/detail', { id });
  return response.data ? { ...response, data: normalizeStyleSet(response.data) } : response;
}
