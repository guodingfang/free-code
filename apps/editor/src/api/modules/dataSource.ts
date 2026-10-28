import type { DataSource, DataSourceListResult, ModuleItem, ModuleListResult } from '@free-code/types';
import { requestClient } from '@/api/request';
import type { WirePage } from '../normalize';
import { toEnabledStatus, toStringArray, toStringId, toStringIds, withTotal } from '../normalize';

export namespace ModuleApi {
  /** 后端 ModuleVO：`id` 是 **integer**，跨实体比较/回写要求同型，故声明 `number | string` 并在入口 `toStringId`。 */
  export interface ModuleVO {
    id: number | string;
    code: string;
    name: string;
    description: string;
    status: number;
    leader: string;
    icon: string;
    envs: Record<string, unknown>;
    styleSetIds: Array<number | string>;
    defaultDictScopes: Record<string, unknown>;
    createdAt: string;
    updatedAt: string;
  }
}

export namespace DataSourceApi {
  /** 后端 PgDataSource：`id` / `moduleIds` / `status` 是 integer；`sourceType` 是裸 string，**原样透传**（猜白名单会改坏 `database`）。 */
  export interface PgDataSource {
    id: number | string;
    code: string;
    name: string;
    moduleIds: Array<number | string> | null;
    description: string;
    sourceType: string;
    status: number;
    createdAt: string;
    updatedAt: string;
  }
}

/**
 * 规格差异（入口收敛）：`/modules/list` 返回裸数组且 status 是 integer；`/dataSources/list` 不认 `status` 过滤（入口筛）；
 * 各 VO 的 id/moduleIds 是 integer，需转 string 才能跨实体比较。
 */
function toModuleItem(module: ModuleApi.ModuleVO): ModuleItem {
  const rawStatus: unknown = module.status;
  return {
    ...module,
    id: toStringId(module.id),
    status: toEnabledStatus(rawStatus),
    styleSetIds: toStringArray(module.styleSetIds),
    // 快照里是裸 object，原样透传不猜形状
    envs: (module.envs ?? {}) as ModuleItem['envs'],
    defaultDictScopes: module.defaultDictScopes as unknown as ModuleItem['defaultDictScopes'],
  };
}

/** `autoLoad` 后端没有，显式给 `false`：`ElSwitch` 拿到非布尔值会在挂载时自己 emit change（打开弹窗即改数据）。 */
function toDataSourceItem(dataSource: DataSourceApi.PgDataSource): DataSource {
  const rawStatus: unknown = dataSource.status;
  return {
    ...dataSource,
    id: toStringId(dataSource.id),
    moduleIds: toStringArray(dataSource.moduleIds),
    status: toEnabledStatus(rawStatus),
    // sourceType 白名单未核实，原样透传
    sourceType: dataSource.sourceType as unknown as DataSource['sourceType'],
    autoLoad: false,
  };
}

/** 全量模块列表（不分页，返回裸数组）；`total` 取 `list.length`，取不到给空列表。 */
export async function getModulesApi(): Promise<ModuleListResult> {
  const modules = await requestClient.post<ModuleApi.ModuleVO[] | null>('/modules/list');
  const list = Array.isArray(modules) ? modules.map(toModuleItem) : [];
  return { list, total: list.length };
}

/** 指定模块已启用的数据源：接口不认 status 过滤，取 100 条后在入口筛。 */
export async function getModuleDataSourcesApi(moduleId: string): Promise<DataSourceListResult> {
  const page = await requestClient.post<WirePage<DataSourceApi.PgDataSource> | null>('/dataSources/list', {
    moduleIds: toStringIds([moduleId]),
    page: 1,
    pageSize: 100,
  });
  const { list } = withTotal(page);
  const enabled = list.map(toDataSourceItem).filter((dataSource) => dataSource.status === 'enabled');
  return { list: enabled, total: enabled.length };
}
