import type { ApiResponse, DataSource, DataSourceListResult, ModuleItem, ModuleListResult } from '@free-code/types';
import { post } from './request';
import { toEnabledStatus, toStringArray, toStringId } from './normalize';

/**
 * 与本文件相关的三处规格差异，全部在入口收敛，调用方不感知：
 *
 *  1. `POST /modules/list` 返回**裸数组** `ModuleVO[]`，不是 `{ list, total }`；
 *     且 `ModuleVO.status` 是 integer（1 启用 / 0 停用），前端是 `'enabled' | 'disabled'`。
 *  2. `POST /dataSources/list` 的请求体只有 page/pageSize/keyword/moduleId ——
 *     这里传的 `status: 'enabled'` 后端**收不到也不认**。所以「已启用」在入口筛，
 *     不筛的话禁用数据源会照样出现在导入弹窗里（调用方不看 status）。
 *     该接口虽然是服务端分页，但这是**选择器**不是分页表格：一次取该模块的全量（100 条足够）
 *     再筛，结果集就是用户期望的那几个，不会有「总数对不上」的错觉。
 *  3. `PgDataSource` 的 id / moduleId 是 integer，status 是 integer，前端类型都是 string / 枚举。
 *     跨实体比较（如 `modules.some((module) => module.id === pageStore.moduleId)`）要求两侧同型。
 */

function normalizeModule(module: ModuleItem): ModuleItem {
  const rawStatus: unknown = (module as { status?: unknown }).status;
  return {
    ...module,
    id: toStringId(module.id),
    status: toEnabledStatus(rawStatus),
    styleSetIds: toStringArray((module as { styleSetIds?: unknown }).styleSetIds),
  };
}

function normalizeDataSource(dataSource: DataSource): DataSource {
  const raw: { status?: unknown; moduleId?: unknown } = dataSource;
  return {
    ...dataSource,
    id: toStringId(dataSource.id),
    moduleId: toStringId(raw.moduleId),
    status: toEnabledStatus(raw.status),
  };
}

/** 全量模块列表（「从模块数据源导入」弹窗的模块选择器） */
export async function getModules(): Promise<ApiResponse<ModuleListResult>> {
  const response = await post<ModuleItem[]>('/modules/list');
  if (response.code !== 0 || !Array.isArray(response.data)) {
    return { ...response, data: { list: [], total: 0 } };
  }
  const list = response.data.map(normalizeModule);
  return { ...response, data: { list, total: list.length } };
}

/** 指定模块已启用的数据源（导入后快照进页面 apis） */
export async function getModuleDataSources(moduleId: string): Promise<ApiResponse<DataSourceListResult>> {
  const response = await post<DataSourceListResult>('/dataSources/list', { moduleId, page: 1, pageSize: 100 });
  if (response.code !== 0 || !response.data || !Array.isArray(response.data.list)) {
    return { ...response, data: { list: [], total: 0 } };
  }
  const list = response.data.list.map(normalizeDataSource).filter((dataSource) => dataSource.status === 'enabled');
  return { ...response, data: { list, total: list.length } };
}
