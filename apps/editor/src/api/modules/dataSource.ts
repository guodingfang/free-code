import type { DataSource, DataSourceListResult, ModuleItem, ModuleListResult } from '@free-code/types';
import { requestClient } from '@/api/request';
import type { WirePage } from '../normalize';
import { toEnabledStatus, toStringArray, toStringId, toStringIds, withTotal } from '../normalize';

export namespace ModuleApi {
  /**
   * 后端 ModuleVO（快照 #/components/schemas/ModuleVO）里编辑器用得到的字段。
   *
   * ⚠️ 与 `apps/admin/src/api/modules/module.ts` 的同名接口有一处**实质差别**：admin 那份把 `id`
   * 直接声明成 `string`（它不做转换），而编辑器必须收 —— `ModuleVO.id` 后端是 **integer**，
   * 编辑器里到处是跨实体比较与回写：`modules.some((module) => module.id === pageStore.moduleId)`、
   * `form.moduleId = modules[0].id` 再发给 `/components`。两侧不同型就永远匹配不上。
   * 所以这里声明成 `number | string`，入口 `toStringId`。
   */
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
  /**
   * 后端 PgDataSource（快照 #/components/schemas/PgDataSource）里编辑器用得到的字段：
   * `id` / `moduleIds[]` 的元素是 integer，`status` 是 integer（域类型是 `'enabled' | 'disabled'`）。
   *
   * `sourceType` 在快照里是**裸 string、没有任何 enum**（域类型是 `api | database | static | expression`）——
   * 后端认哪些值没核实过，**原样透传**（凭空猜一个白名单会把 `database` 静默改成 `api`，那是编数据）。
   *
   * 后端**没有** `autoLoad` 等一长串域类型独有字段（那些是 `ApiDefinition` 的丰富字段）——
   * 入口显式补 `false`，见 `toDataSourceItem`。
   */
  export interface PgDataSource {
    id: number | string;
    code: string;
    name: string;
    /** 归属模块：与模块多对多 */
    moduleIds: Array<number | string> | null;
    description: string;
    sourceType: string;
    status: number;
    createdAt: string;
    updatedAt: string;
  }
}

/**
 * 与本文件相关的三处规格差异，全部在入口收敛，调用方不感知：
 *
 *  1. `POST /modules/list` 返回**裸数组** `ModuleVO[]`，不是 `{ list, total }`；
 *     且 `ModuleVO.status` 是 integer（1 启用 / 0 停用），前端是 `'enabled' | 'disabled'`。
 *  2. `POST /dataSources/list` 的请求体只有 page/pageSize/keyword/moduleIds ——
 *     这里传的 `status: 'enabled'` 后端**收不到也不认**。所以「已启用」在入口筛，
 *     不筛的话禁用数据源会照样出现在导入弹窗里（调用方不看 status）。
 *     该接口虽然是服务端分页，但这是**选择器**不是分页表格：一次取该模块的全量（100 条足够）
 *     再筛，结果集就是用户期望的那几个，不会有「总数对不上」的错觉。
 *  3. `PgDataSource` 的 id / moduleIds 是 integer（数组），status 是 integer，前端类型都是 string / string[] / 枚举。
 *     跨实体比较（如 `modules.some((module) => module.id === pageStore.moduleId)`）要求两侧同型。
 */
function toModuleItem(module: ModuleApi.ModuleVO): ModuleItem {
  const rawStatus: unknown = module.status;
  return {
    ...module,
    id: toStringId(module.id),
    status: toEnabledStatus(rawStatus),
    styleSetIds: toStringArray(module.styleSetIds),
    // `envs` / `defaultDictScopes` 在快照里都是裸 object（无内部契约），域类型是前端的期望形状
    // —— 原样透传，不在边界猜（同 `apps/admin/src/api/modules/module.ts` 的处理）
    envs: (module.envs ?? {}) as ModuleItem['envs'],
    defaultDictScopes: module.defaultDictScopes as unknown as ModuleItem['defaultDictScopes'],
  };
}

/**
 * PgDataSource → 域类型 DataSource。
 *
 * `autoLoad` 后端没有 —— 显式给 `false`，别让 `undefined` 流进表单里的开关：
 * 导入的数据源会在 `PageInterface/ApiDialog.tsx:167` 用 `type: 'switch'` 渲染，而 `ElSwitch`
 * 拿到非严格布尔的 modelValue 会在**挂载时**自己 emit 一次 change（等于打开弹窗就改数据）。
 * 另一处 `PageData/index.tsx:47` 读 `definition.autoLoad` 决定是否 reload，`false` 与 `undefined`
 * 在那里同为假值，行为不变。
 */
function toDataSourceItem(dataSource: DataSourceApi.PgDataSource): DataSource {
  const rawStatus: unknown = dataSource.status;
  return {
    ...dataSource,
    id: toStringId(dataSource.id),
    moduleIds: toStringArray(dataSource.moduleIds),
    status: toEnabledStatus(rawStatus),
    // `sourceType` 快照没给白名单（见 PgDataSource 注释），前端四态直接对上，不猜
    sourceType: dataSource.sourceType as unknown as DataSource['sourceType'],
    autoLoad: false,
  };
}

/**
 * 全量模块列表（「从模块数据源导入」/「导入字典」/「导入变量」的模块选择器）。
 *
 * `total` 用 `list.length` 而不是后端给的值 —— 该接口**不分页**，返回的就是全量裸数组，
 * 与今天的行为一致。取不到时给空列表（今天 `code !== 0 → { list: [], total: 0 }` 同款）。
 */
export async function getModulesApi(): Promise<ModuleListResult> {
  const modules = await requestClient.post<ModuleApi.ModuleVO[] | null>('/modules/list');
  const list = Array.isArray(modules) ? modules.map(toModuleItem) : [];
  return { list, total: list.length };
}

/** 指定模块已启用的数据源（导入后快照进页面 apis；数据源与模块多对多 → moduleIds 单元素查询） */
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
