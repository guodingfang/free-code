import type { ComponentAsset, ComponentAssetContent, ComponentListResult } from '@free-code/types';
import { requestClient } from '@/api/request';
import type { WirePage } from '../normalize';
import {
  toComponentVisibility,
  toEnabledStatus,
  toEnabledStatusCode,
  toNumber,
  toStringId,
  withTotal,
} from '../normalize';

export namespace ComponentApi {
  /** 后端 PgComponent：`version` 是 string，`id`/`moduleId` 是 integer，`status` 1 启用 / 0 停用；**没有 `content`**，只有 `contentRef`。 */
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

  /** 写方向 body：后端收整个实体（无 *CreateDTO），域类型独有字段由索引签名兜住、原样送。 */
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
 * 入口收敛：`version` string→number（否则 `+1`/排序变成字符串拼接）；id/moduleId integer→string；status/visibility → 域枚举。
 */
function toComponentItem(component: ComponentApi.PgComponent): ComponentAsset {
  return {
    ...component,
    id: toStringId(component.id),
    moduleId: toStringId(component.moduleId),
    version: toNumber(component.version),
    status: toEnabledStatus(component.status),
    visibility: toComponentVisibility(component.visibility),
  };
}

/**
 * ⚠️ 已知缺口：后端忽略 `status` / `includeContent`（body 仅 page/pageSize/keyword/moduleId），会列出全部组合组件且拿不到 content 快照。
 */
export async function getPublishedComponentsApi(): Promise<ComponentListResult> {
  const page = await requestClient.post<WirePage<ComponentApi.PgComponent> | null>('/components/list', {
    status: toEnabledStatusCode('enabled'),
    includeContent: 1,
    page: 1,
    pageSize: 100,
  });
  const { list, total } = withTotal(page);
  return { list: list.map(toComponentItem), total };
}

/** 存为组合组件；`null` = 后端没给实体（见 api/request.ts） */
export async function createComponentApi(payload: ComponentApi.CreateDTO): Promise<ComponentAsset | null> {
  const component = await requestClient.post<ComponentApi.PgComponent | null>('/components', payload);
  return component ? toComponentItem(component) : null;
}
