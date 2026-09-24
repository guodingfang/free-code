import type { ComponentAsset, ComponentAssetContent, ComponentListResult } from '@free-code/types';
import { requestClient } from '@/api/request';
import type { WirePage } from '../normalize';
import { toNumber, toStringId, withTotal } from '../normalize';

export namespace ComponentApi {
  /**
   * 后端 PgComponent（快照 #/components/schemas/PgComponent）里本编辑器用得到的字段。
   *
   * 入口适配两处：`version` 规格里是 **string**（域类型是 number）、id / moduleId 是 **integer**
   * （域类型是 string，跨实体比较要求两侧同型）。字段表与 `apps/admin/src/api/modules/component.ts`
   * 同一份快照，这里只列编辑器会读到的。
   *
   * ⚠️ 后端**没有 `content`**（只有 `contentRef`，且规格里没有接口能取回子树）—— 所以「拖入组合组件」
   * 拿不到子树快照，详见 `getPublishedComponentsApi` 的注释。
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
   * 写方向 body（`POST /components`）。后端收**整个实体**（没有 *CreateDTO），
   * 这里声明调用方真正会填的字段 + 索引签名兜住域类型独有的字段，写完原样送 ——
   * 与既有行为一致（后端若严格校验会 1001，见计划「只记录在案」）。
   */
  export interface CreateDTO extends Partial<PgComponent> {
    code: string;
    name: string;
    moduleId: string;
    content: ComponentAssetContent;
    operator?: string;
    [extraDomainField: string]: unknown;
  }
}

/**
 * PgComponent → 域类型 ComponentAsset，在本文件（数据入口）收敛三处差异：
 *
 *  1. `version` 后端是 string，前端类型是 number。不转的话 `v{row.version}` 看着正常，
 *     但任何数值比较（`version + 1`、排序）都会变成字符串拼接。
 *  2. `id` / `moduleId` 是 integer，前端是 string —— 编辑器里到处是
 *     `modules.some((module) => module.id === moduleId)` 这类比较，两侧必须同型。
 *  3. `status` 的映射表未知（规格没给出 integer 与 `draft/published/offline/deprecated` 的对应
 *     关系，模块的 status 才有「1启用 0停用」）—— **凭空猜一个映射就是编数据**，原样透传。
 */
function toComponentItem(component: ComponentApi.PgComponent): ComponentAsset {
  return {
    ...component,
    id: toStringId(component.id),
    moduleId: toStringId(component.moduleId),
    version: toNumber(component.version),
    status: component.status as unknown as ComponentAsset['status'],
    visibility: component.visibility as unknown as ComponentAsset['visibility'],
  };
}

/**
 * 编辑器左栏「自定义组件」面板：已发布的组合组件（供拖入画布）。
 *
 * ⚠️ 已知缺口（未修，需后端确认）：这里传的 `status: 'published'` 与 `includeContent: 1`
 * **后端都不认** —— `POST /components/list` 的请求体是 `GenericListDTO`
 * （只有 page / pageSize / keyword / moduleId）。所以这个面板目前会列出**所有**组合组件，
 * 且**拿不到 content 快照**（拖入所需的子树）。前端补不了筛：`PgComponent.status` 是 integer，
 * 而规格没给出它与 `draft/published/offline/deprecated` 的对应关系 —— 猜一个就是编数据。
 * 要修得先拿到这张对应表，或者让后端支持 status / includeContent 入参。
 *
 * 拿不到列表时返回空列表而不是抛错：面板空着是「暂无已发布的组合组件」，
 * 与今天 `code !== 0 → { list: [], total: 0 }` 的行为一致。
 */
export async function getPublishedComponentsApi(): Promise<ComponentListResult> {
  const page = await requestClient.post<WirePage<ComponentApi.PgComponent> | null>('/components/list', {
    status: 'published',
    includeContent: 1,
    page: 1,
    pageSize: 100,
  });
  const { list, total } = withTotal(page);
  return { list: list.map(toComponentItem), total };
}

/** 存为组合组件（画布选中子树 → SaveCompositeDialog 提交）。`null` = 后端没给实体（见 api/request.ts） */
export async function createComponentApi(payload: ComponentApi.CreateDTO): Promise<ComponentAsset | null> {
  const component = await requestClient.post<ComponentApi.PgComponent | null>('/components', payload);
  return component ? toComponentItem(component) : null;
}
