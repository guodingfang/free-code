import type { ApiResponse, ComponentAsset, ComponentAssetContent, ComponentListResult } from '@free-code/types';
import { post } from './request';
import { toNumber, toStringId } from './normalize';

/**
 * 编辑器左栏「自定义组件」面板。
 *
 * 入口适配两处：`PgComponent.version` 规格里是 string（前端是 number）、
 * id / moduleId 是 integer（前端是 string）。
 *
 * ⚠️ 已知缺口（未修，需后端确认）：这里传的 `status: 'published'` 与 `includeContent: 1`
 * **后端都不认** —— `POST /components/list` 的请求体是 `GenericListDTO`
 * （只有 page / pageSize / keyword / moduleId）。所以这个面板目前会列出**所有**组合组件，
 * 且**拿不到 content 快照**（拖入所需的子树）。前端补不了筛：`PgComponent.status` 是 integer，
 * 而规格没给出它与 `draft/published/offline/deprecated` 的对应关系 —— 猜一个就是编数据。
 * 要修得先拿到这张对应表，或者让后端支持 status / includeContent 入参。
 */

function normalizeComponent(component: ComponentAsset): ComponentAsset {
  const raw: { id?: unknown; moduleId?: unknown; version?: unknown } = component;
  return {
    ...component,
    id: toStringId(raw.id),
    moduleId: toStringId(raw.moduleId),
    version: toNumber(raw.version),
  };
}

/** 编辑器左栏「自定义组件」面板：已发布组合组件（含 content 快照，拖入时整体 materialize） */
export async function getPublishedComponents(): Promise<ApiResponse<ComponentListResult>> {
  const response = await post<ComponentListResult>('/components/list', {
    status: 'published',
    includeContent: 1,
    page: 1,
    pageSize: 100,
  });
  if (response.code !== 0 || !response.data || !Array.isArray(response.data.list)) {
    return { ...response, data: { list: [], total: 0 } };
  }
  return { ...response, data: { ...response.data, list: response.data.list.map(normalizeComponent) } };
}

/** 存为组合组件（画布选中子树 → SaveCompositeDialog 提交） */
export async function createComponent(payload: {
  code: string;
  name: string;
  moduleId: string;
  description?: string;
  content: ComponentAssetContent;
  operator?: string;
}): Promise<ApiResponse<ComponentAsset>> {
  const response = await post<ComponentAsset>('/components', payload);
  return response.data ? { ...response, data: normalizeComponent(response.data) } : response;
}
