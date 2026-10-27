import type { DataSource, DataSourceListResult } from '@free-code/types';
import { requestClient } from '@/api/request';
import type { WirePage } from '../normalize';
import { toEnabledStatus, toEnabledStatusCode, toStringArray, toStringId, toStringIds, withTotal } from '../normalize';

export namespace DataSourceApi {
  /**
   * 后端 PgDataSource（快照 #/components/schemas/PgDataSource）。四处要点：
   *
   *  1. `id` 与 `moduleIds[]` 的元素都是 **integer**，前端是 string / string[]；
   *  2. `status` 快照写的是 **integer**，但 mock 落库/返回的是 `'enabled'` 字符串 —— 两种都收
   *     （域类型是 `'enabled' | 'disabled'`，入口用 `toEnabledStatus` 归一）；
   *  3. `sourceType` 在快照里是**裸 `string`、没有任何 enum**，mock 也原样存 —— 也就是说
   *     后端认哪些值**没核实过**。所以这里**原样透传**（不再收窄成 api/static/expression：
   *     凭空猜一个白名单会把 `database` 静默改成 `api`，那是编数据）。
   *     ⚠️ 待确认：表单里能选「SQL 数据库」（`database`），后端是否支持需实测；
   *  4. 后端**没有** `autoLoad` / `baseApi` / `stgApi` / `preApi` / `prdApi` / `contract` / `timeout` /
   *     `sendOn` / `isCors` 等一长串字段（那些是域类型 ApiDefinition 的丰富字段，P1 已核实后端没有）。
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

  /**
   * 数据源列表查询。
   *
   * `moduleIds` 是**多选筛选**：空（或省略）= 不按模块过滤，非空 = 命中任一模块。
   *
   * ⚠️ `status` 这个参数**后端不认**：`POST /dataSources/list` 的请求体是 `GenericListDTO`
   * （只有 page / pageSize / keyword / moduleIds），传 status 会被静默忽略，
   * 也就是说列表页的状态筛选当前不起作用 —— 这是后端的缺口，不是前端少传了什么。
   * 这里**不做**客户端补筛：该接口是**服务端分页**的，只对当前一页做筛选会得到
   * 「总数 42、本页 3 条」这种更误导的结果。要么后端加上 status 入参，要么前端改成
   * 先取全量再本地筛 —— 两者都需要拍板，所以先如实留在这里。
   */
  export interface ListQuery {
    keyword?: string;
    page: number;
    pageSize: number;
    moduleIds?: string[];
    status?: string;
  }

  /**
   * 写方向 body：`POST /dataSources` 与 `/dataSources/update` 都收**整个实体**（没有 *UpdateDTO）。
   *
   * 调用方（数据源表单）送的是整个域对象 —— 里面绝大多数字段后端**都没有**（见 `PgDataSource` 第 4 条）。
   * 与既有行为一致地原样送出（后端静默忽略），故这里用索引签名兜住那些域独有字段。
   */
  export interface WriteBody extends Partial<Omit<PgDataSource, 'status' | 'id'>> {
    id?: string;
    /** 创建时调用方送前端枚举、更新时入口转成 integer，两种都收 */
    status?: number | string;
    [extraDomainField: string]: unknown;
  }
}

/**
 * PgDataSource → 域类型 DataSource，在本文件（数据入口）收敛三处差异：
 *
 *  1. `PgDataSource` 的 id / moduleIds 是 integer（数组），前端是 string / string[]。跨实体比较
 *     （`moduleIds.includes(module.id)`）要两侧同型，否则只显示裸 id。
 *  2. `status` 后端（快照）是 integer、mock 给字符串，统一收成 `'enabled' | 'disabled'`。
 *  3. `autoLoad` 后端没有 —— 显式给 `false`，别让 `undefined` 流进表单里的开关
 *     （ElSwitch 拿到非布尔值会在挂载时自己 emit 一次 change，见 `api/menu.ts` 的注释）。
 *
 * `sourceType` **不转**：快照没给白名单（见 `PgDataSource` 第 3 条），域类型的四态直接对上。
 */
function toDataSourceItem(source: DataSourceApi.PgDataSource): DataSource {
  const rawStatus: unknown = source.status;
  return {
    ...source,
    id: toStringId(source.id),
    moduleIds: toStringArray(source.moduleIds),
    status: toEnabledStatus(rawStatus),
    sourceType: source.sourceType as unknown as DataSource['sourceType'],
    autoLoad: false,
  };
}

/** 数据源列表（keyword / moduleIds 服务端生效；status 见 ListQuery 说明） */
export async function getDataSourceListApi(params: DataSourceApi.ListQuery): Promise<DataSourceListResult> {
  const { moduleIds, ...rest } = params;
  const page = await requestClient.post<WirePage<DataSourceApi.PgDataSource>>('/dataSources/list', {
    ...rest,
    // 空数组 = 不加模块条件（不是「只要没有模块的数据源」），所以干脆不送这个键
    ...(moduleIds?.length ? { moduleIds: toStringIds(moduleIds) } : {}),
  });
  const { list, total } = withTotal(page);
  return { list: list.map(toDataSourceItem), total };
}

export async function getDataSourceDetailApi(id: string): Promise<DataSource | null> {
  const source = await requestClient.get<DataSourceApi.PgDataSource | null>('/dataSources/detail', { params: { id } });
  return source ? toDataSourceItem(source) : null;
}

export async function createDataSourceApi(data: Partial<DataSource>): Promise<DataSource> {
  const { status, moduleIds, ...rest } = data;
  const body: DataSourceApi.WriteBody = {
    ...rest,
    // 写方向按字符串原样送（见 `toStringIds`：int64 转 number 会丢精度）
    ...(moduleIds === undefined ? {} : { moduleIds: toStringIds(moduleIds) }),
    // 写方向把前端枚举收成 integer（后端 status 是 1/0，见 PgDataSource 第 2 条）
    ...(status === undefined ? {} : { status: toEnabledStatusCode(status) }),
  };
  return toDataSourceItem(await requestClient.post<DataSourceApi.PgDataSource>('/dataSources', body));
}

export async function updateDataSourceApi(
  id: string,
  partial: Partial<
    Pick<DataSource, 'code' | 'name' | 'moduleIds' | 'status' | 'description' | 'sourceType' | 'autoLoad'>
  > &
    Omit<Partial<DataSource>, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<DataSource> {
  const { status, moduleIds, ...rest } = partial;
  const body: DataSourceApi.WriteBody = {
    ...rest,
    id,
    // 只送调用方显式给过的字段：局部保存不该把没提的字段一起覆盖掉
    ...(moduleIds === undefined ? {} : { moduleIds: toStringIds(moduleIds) }),
    ...(status ? { status: toEnabledStatusCode(status) } : {}),
  };
  return toDataSourceItem(await requestClient.post<DataSourceApi.PgDataSource>('/dataSources/update', body));
}

export async function deleteDataSourceApi(id: string): Promise<void> {
  await requestClient.post('/dataSources/delete', { id });
}
