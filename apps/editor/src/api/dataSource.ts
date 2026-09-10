import type { ApiResponse, DataSourceListResult, ModuleListResult } from '@free-code/types';
import { post } from './request';

/** 全量模块列表（「从模块数据源导入」弹窗的模块选择器） */
export async function getModules(): Promise<ApiResponse<ModuleListResult>> {
  return post<ModuleListResult>('/modules/list', { page: 1, pageSize: 100 });
}

/** 指定模块已启用的数据源（editor 侧仅消费 enabled，导入后快照进页面 apis） */
export async function getModuleDataSources(moduleId: string): Promise<ApiResponse<DataSourceListResult>> {
  return post<DataSourceListResult>('/dataSources/list', { moduleId, status: 'enabled', page: 1, pageSize: 100 });
}
