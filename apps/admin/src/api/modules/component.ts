import type { ComponentAsset, ComponentListResult, ComponentStatus } from '@free-code/types';
import { requestClient } from '@/api/request';
import type { WirePage } from '../normalize';
import { toNumber, toStringId, withTotal } from '../normalize';

export namespace ComponentApi {
  /**
   * 后端 PgComponent（快照 #/components/schemas/PgComponent）。
   *
   * `status` 是 **integer**，但规格**没有**给出 1/2/3/4 与 `draft/published/offline/deprecated`
   * 的对应关系（模块的 status 规格里明确写了「1启用 0停用」，这里没有）。**凭空猜一个映射就是编数据** ——
   * 需要向后端确认这张对应表，确认后在入口补一个 `toComponentStatus`。
   *
   * `version` 规格里是 **string**（域类型是 number，入口转）；`visibility` 后端只有 `public/private`，
   * 而域类型是 `platform / shared / module` —— 两组枚举语义不对应，入口**不猜**映射（同 status）；
   * **没有 `content`**（只有 `contentRef`，且规格里没有接口能取回子树）。
   */
  export interface PgComponent {
    id: number | string;
    code: string;
    name: string;
    moduleId: number | string;
    description: string;
    status: number;
    version: string;
    visibility: string;
    contentRef: string;
    author: string;
    createdAt: string;
    updatedAt: string;
  }

  /**
   * 组合组件列表查询。
   *
   * ⚠️ `status` / `visibility` / `includeContent` 三个参数**后端都不认**：
   * `POST /components/list` 的请求体是 `GenericListDTO`（只有 page / pageSize / keyword / moduleId）。
   * 也就是说列表页的状态筛选、`includeContent=1` 取 content 都拿不到 —— 属后端缺口。
   * 这里**无法**像其他模块那样在入口补筛，因为 `PgComponent.status` 是 integer 而映射表未知（见上）。
   */
  export interface ListQuery {
    keyword?: string;
    page: number;
    pageSize: number;
    moduleId?: string;
    status?: string;
    visibility?: string;
    includeContent?: number;
  }

  /**
   * 写方向 body：`POST /components` 与 `/components/update` 都收**整个实体**（没有 *UpdateDTO）。
   *
   * 调用方（组件资产表单）送的是 `Partial<ComponentAsset>`：里面有 `status`（前端四态字符串）、
   * `version`（number）、`content` 等后端对不上的字段，故在这里如实声明成两种都收 + 索引签名兜住
   * 域类型独有的字段，写完原样送 —— 与既有行为一致（后端若严格校验会 1001，见计划「只记录在案」#3）。
   */
  export interface WriteBody extends Partial<Omit<PgComponent, 'status' | 'version'>> {
    id?: string;
    status?: number | string;
    version?: string | number;
    [extraDomainField: string]: unknown;
  }
}

/**
 * PgComponent → 域类型 ComponentAsset，在本文件（数据入口）收敛三处差异：
 *
 *  1. `version` 后端是 string，前端类型是 number。不转的话 `v{row.version}` 显示正常，
 *     但任何数值比较（`version + 1`、排序）都会变成字符串拼接。
 *  2. `id` / `moduleId` 是 integer，前端是 string（跨实体比较要求两侧同型）。
 *  3. `status` 的映射表未知 —— 原样透传（类型上收窄成域枚举），不猜（见 `PgComponent` 注释）。
 *     列表页因此会落进 `STATUS_TAG[row.status] || 'info'` 的兜底分支，与今天一致。
 */
function toComponentItem(component: ComponentApi.PgComponent): ComponentAsset {
  return {
    ...component,
    id: toStringId(component.id),
    moduleId: toStringId(component.moduleId),
    version: toNumber(component.version),
    // visibility 两组枚举**语义不对应**（后端只有 public / private，域类型是 platform / shared / module）
    // —— 不猜映射，原样透传（与 status 同一处理原则，见计划「只记录在案」#4）
    visibility: component.visibility as unknown as ComponentAsset['visibility'],
    status: component.status as unknown as ComponentStatus,
  };
}

/** 组合组件列表（keyword / moduleId 服务端生效；status / visibility / includeContent 见 ListQuery 说明） */
export async function getComponentListApi(params: ComponentApi.ListQuery): Promise<ComponentListResult> {
  const page = await requestClient.post<WirePage<ComponentApi.PgComponent>>('/components/list', params);
  const { list, total } = withTotal(page);
  return { list: list.map(toComponentItem), total };
}

export async function getComponentDetailApi(id: string): Promise<ComponentAsset | null> {
  const component = await requestClient.get<ComponentApi.PgComponent | null>('/components/detail', { params: { id } });
  return component ? toComponentItem(component) : null;
}

export async function createComponentApi(data: Partial<ComponentAsset>): Promise<ComponentAsset> {
  const body: ComponentApi.WriteBody = data;
  return toComponentItem(await requestClient.post<ComponentApi.PgComponent>('/components', body));
}

export async function updateComponentApi(id: string, partial: Partial<ComponentAsset>): Promise<ComponentAsset> {
  const body: ComponentApi.WriteBody = { ...partial, id };
  return toComponentItem(await requestClient.post<ComponentApi.PgComponent>('/components/update', body));
}

/**
 * 状态机动作（publish / offline / deprecate）：走 update，publish 时 version+1。
 * 注意：送的是前端枚举字符串，而后端 `PgComponent.status` 是 integer —— 这个「怎么转」
 * 与 `PgComponent` 注释里那条是同一个待确认问题（后端收到字符串会怎么处理，未经实测）。
 */
export async function updateComponentStatusApi(id: string, status: ComponentStatus): Promise<ComponentAsset> {
  const body: ComponentApi.WriteBody = { id, status };
  return toComponentItem(await requestClient.post<ComponentApi.PgComponent>('/components/update', body));
}

export async function deleteComponentApi(id: string): Promise<void> {
  await requestClient.post('/components/delete', { id });
}

// re-export 状态类型，避免页面各自引用
export type { ComponentStatus };
