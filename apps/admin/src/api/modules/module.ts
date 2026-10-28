import type { ModuleItem, ModuleListResult, ModuleStatus, RequestInterceptors } from '@free-code/types';
import { requestClient } from '@/api/request';
import { toEnabledStatus, toEnabledStatusCode, toStringArray } from '../normalize';

export namespace ModuleApi {
  /**
   * 后端 ModuleVO：status 是 integer；styleSetIds 规格为 number[] 但 Long 可能序列化成字符串，
   * 两者都收；envs/defaultDictScopes 是裸 object（无契约），原样透传不猜结构；
   * interceptors 是模块级 L1 拦截器，单个 Object 不随环境。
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
    interceptors?: RequestInterceptors;
    styleSetIds: Array<number | string>;
    defaultDictScopes: Record<string, unknown>;
    createdAt: string;
    updatedAt: string;
  }

  /** 前端契约，不是后端 DTO：POST /modules/list 没有请求体，筛选/分页参数会被忽略 */
  export interface ListQuery {
    keyword?: string;
    page: number;
    pageSize: number;
    status?: ModuleStatus | '';
  }

  /** 后端 ModuleCreateDTO（写方向 status 送 integer） */
  export interface CreateDTO {
    code: string;
    name: string;
    description?: string;
    status?: number;
    leader?: string;
    icon?: string;
  }

  /**
   * ⚠️ 规格必填 id + code + name，而详情页局部保存只送 styleSetIds/envs，后端若严格校验会回 1001
   * （既有契约缺口，只记录在案）。
   */
  export interface UpdateDTO extends Partial<CreateDTO> {
    id: string;
    envs?: ModuleItem['envs'];
    /** null / {} 表示清空 */
    interceptors?: RequestInterceptors | null;
    styleSetIds?: string[];
    defaultDictScopes?: string[];
  }
}

/**
 * 入口收敛三处差异：status 归一（否则筛选/标签全错）、id 与 styleSetIds 转 string
 * （includes 比较需同型）；/modules/list 返回裸数组且无请求体，故在入口做客户端筛选+分页
 * （该接口本就返回全量，分页接口不可这样补）。
 */
function toModuleItem(module: ModuleApi.ModuleVO): ModuleItem {
  const rawStatus: unknown = module.status;
  return {
    ...module,
    status: toEnabledStatus(rawStatus),
    styleSetIds: toStringArray(module.styleSetIds),
    // 裸 object 无内部契约，原样透传不猜
    envs: (module.envs ?? {}) as ModuleItem['envs'],
    defaultDictScopes: module.defaultDictScopes as unknown as ModuleItem['defaultDictScopes'],
  };
}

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
    /** null / {} 表示清空（与 env 解耦，单独提交） */
    interceptors?: RequestInterceptors | null;
  },
): Promise<ModuleItem> {
  const { status, ...rest } = partial;
  const body: Omit<ModuleApi.UpdateDTO, 'id'> = {
    ...rest,
    // 只送显式给过的字段，局部保存不覆盖未提及字段
    ...(status ? { status: toEnabledStatusCode(status) } : {}),
  };
  return toModuleItem(await requestClient.post<ModuleApi.ModuleVO>('/modules/update', { id, ...body }));
}

export async function deleteModuleApi(id: string): Promise<void> {
  await requestClient.post('/modules/delete', { id });
}
