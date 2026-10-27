import type { ModuleItem, ModuleListResult, ModuleStatus, RequestInterceptors } from '@free-code/types';
import { requestClient } from '@/api/request';
import { toEnabledStatus, toEnabledStatusCode, toStringArray } from '../normalize';

export namespace ModuleApi {
  /**
   * 后端 ModuleVO（快照 #/components/schemas/ModuleVO）。四处要点：
   *
   *  1. `status` 是 **integer**（1 启用 / 0 停用），域类型是 `'enabled' | 'disabled'`；
   *  2. `styleSetIds` 在规格里是 `number[]`，但按 README 已知限制 5（Long 会序列化成字符串）
   *     按「数字或字符串」都收，入口 `toStringArray` 收敛；
   *  3. `envs` 在快照里是裸 `object`（**没有内部契约**）—— 域类型的 `ModuleEnvConfig` 是前端的期望，
   *     入口按原样透传，不在边界猜结构；
   *  4. `defaultDictScopes` 在快照里也是 **object**（不是 `string[]`），与域类型对不上，原样透传
   *     （见计划「只记录在案」#4）。
   *  5. `interceptors` 是模块级 L1 拦截器，后端按单个 Object 存储，不分环境；
   *     入口原样透传给域类型。
   */
  export interface ModuleVO {
    id: string;
    code: string;
    name: string;
    description: string;
    status: number;
    leader: string;
    icon: string;
    envs: Record<string, unknown>;
    /** 模块级 L1 请求拦截器（单个 Object，不随环境） */
    interceptors?: RequestInterceptors;
    styleSetIds: Array<number | string>;
    defaultDictScopes: Record<string, unknown>;
    createdAt: string;
    updatedAt: string;
  }

  /**
   * 列表查询参数（前端契约，不是后端 DTO）：`POST /modules/list` **没有请求体** ——
   * 后端会忽略 keyword / status / page / pageSize（见 `getModuleListApi`）。
   */
  export interface ListQuery {
    keyword?: string;
    page: number;
    pageSize: number;
    status?: ModuleStatus | '';
  }

  /** 后端 ModuleCreateDTO（写方向：`status` 送 integer） */
  export interface CreateDTO {
    code: string;
    name: string;
    description?: string;
    status?: number;
    leader?: string;
    icon?: string;
  }

  /**
   * 后端 ModuleUpdateDTO：只送改动字段（局部更新是前端契约，见 `updateModuleApi`）。
   *
   * ⚠️ 规格里必填是 `id + code + name`，而模块详情页的局部保存只送 `styleSetIds` / `envs`
   * （`views/modules/detail.tsx:193,212,250`）—— 后端若真校验就会 1001。这是既有的契约缺口，
   * 本次只标注不改（见计划「只记录在案」#3）。
   */
  export interface UpdateDTO extends Partial<CreateDTO> {
    id: string;
    envs?: ModuleItem['envs'];
    /** 模块级 L1 拦截器；`null` / `{}` 表示清空（保存时用 `{}`，见 views/modules/detail.tsx） */
    interceptors?: RequestInterceptors | null;
    styleSetIds?: string[];
    defaultDictScopes?: string[];
  }
}

/**
 * 模块接口与前端类型有**三处**差异，全部在本文件（数据入口）收敛 ——
 * 写法同 `api/menu.ts` 的 toMenuItem：声明前端类型，运行时把后端的真实形状掰过来。
 *
 *  1. `status` 后端是 integer（1 启用 / 0 停用），前端用 `'enabled' | 'disabled'`。
 *     不转换不只是显示错：`views/modules/index.tsx` 会落进 `STATUS_TAG[row.status] || 'info'`，
 *     筛选下拉送出去的 `'enabled'` 后端也不认。
 *  2. `id` 与 `styleSetIds` 的元素后端都是整数，前端类型是 string。
 *     模块详情页用 `styleSetIds.includes(styleSet.id)` 判勾选，两侧必须同类型才有意义。
 *     统一 `String()` 是安全的：反方向 Jackson 默认允许 `"3"` → Long。
 *  3. `POST /modules/list` 返回**裸数组**，不是 `{ list, total }`；且该接口**没有请求体** ——
 *     后端会忽略 keyword / status / page / pageSize。所以在入口按列表页的真实需要
 *     做一次客户端筛选 + 分页，否则搜索框、状态筛选、分页器全是摆设。
 *     （这里能做客户端分页是因为该接口**本来就不分页**、一次返回全量；分页接口不能这么补。）
 */
function toModuleItem(module: ModuleApi.ModuleVO): ModuleItem {
  const rawStatus: unknown = module.status;
  return {
    ...module,
    status: toEnabledStatus(rawStatus),
    styleSetIds: toStringArray(module.styleSetIds),
    // 快照里是裸 object（无内部契约），域类型是前端的期望形状 —— 原样透传，不在边界猜（见 ModuleVO 注释 3、4）
    envs: (module.envs ?? {}) as ModuleItem['envs'],
    defaultDictScopes: module.defaultDictScopes as unknown as ModuleItem['defaultDictScopes'],
  };
}

/** 模块列表。接口本身不分页不筛选（见上），筛选与分页在入口按前端契约补齐。 */
export async function getModuleListApi(params: ModuleApi.ListQuery): Promise<ModuleListResult> {
  const rows = await requestClient.post<ModuleApi.ModuleVO[]>('/modules/list');
  if (!Array.isArray(rows)) return { list: [], total: 0 };

  let modules = rows.map(toModuleItem);
  const keyword = params.keyword?.trim().toLowerCase();
  if (keyword) {
    modules = modules.filter(
      (module) => module.code.toLowerCase().includes(keyword) || (module.name || '').toLowerCase().includes(keyword),
    );
  }
  if (params.status) modules = modules.filter((module) => module.status === params.status);

  const total = modules.length;
  const page = params.page > 0 ? params.page : 1;
  const pageSize = params.pageSize > 0 ? params.pageSize : 10;
  const start = (page - 1) * pageSize;
  return { list: modules.slice(start, start + pageSize), total };
}

export async function getModuleDetailApi(id: string): Promise<ModuleItem | null> {
  const module = await requestClient.get<ModuleApi.ModuleVO | null>('/modules/detail', { params: { id } });
  return module ? toModuleItem(module) : null;
}

export async function createModuleApi(data: {
  code: string;
  name: string;
  description?: string;
  status?: ModuleStatus;
  leader?: string;
  icon?: string;
}): Promise<ModuleItem> {
  const body: ModuleApi.CreateDTO = { ...data, status: toEnabledStatusCode(data.status ?? 'enabled') };
  return toModuleItem(await requestClient.post<ModuleApi.ModuleVO>('/modules', body));
}

export async function updateModuleApi(
  id: string,
  partial: Partial<
    Pick<
      ModuleItem,
      'name' | 'description' | 'status' | 'leader' | 'icon' | 'envs' | 'styleSetIds' | 'defaultDictScopes'
    >
  > & {
    /** 模块级 L1 拦截器；`null` / `{}` 表示清空（与 env 解耦，单独提交） */
    interceptors?: RequestInterceptors | null;
  },
): Promise<ModuleItem> {
  const { status, ...rest } = partial;
  const body: Omit<ModuleApi.UpdateDTO, 'id'> = {
    ...rest,
    // 只送调用方显式给过的字段：局部保存不该把没提的字段一起覆盖掉
    ...(status ? { status: toEnabledStatusCode(status) } : {}),
  };
  return toModuleItem(await requestClient.post<ModuleApi.ModuleVO>('/modules/update', { id, ...body }));
}

export async function deleteModuleApi(id: string): Promise<void> {
  await requestClient.post('/modules/delete', { id });
}
