import type { ApiResponse, ComponentAsset, ComponentAssetContent, ComponentListResult } from '@free-code/types';
import { post } from './request';

/** 编辑器左栏「自定义组件」面板：已发布组合组件（含 content 快照，拖入时整体 materialize） */
export async function getPublishedComponents(): Promise<ApiResponse<ComponentListResult>> {
  return post<ComponentListResult>('/components/list', { status: 'published', includeContent: 1, page: 1, pageSize: 100 });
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
  return post<ComponentAsset>('/components', payload);
}
