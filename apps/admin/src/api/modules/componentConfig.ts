import type { ComponentConfigItem } from '@free-code/types';
import { requestClient } from '@/api/request';
import { toStringArray, toStringId } from '../normalize';

export namespace ComponentConfigApi {
  /**
   * 后端 PgComponentConfig（快照 #/components/schemas/PgComponentConfig）。
   *
   * `id` 是 integer、`disabled` 是 integer 0/1、`source` 是裸 string（域类型是 `system | custom`）。
   * `childTypes` 是**扁平**的 `string[]`（后端没有"按插槽限制"这一维）。
   * 后端**没有** `remoteUrl` / `remoteCssUrl` / `override` 三个字段（那三个是 mock 时期编的）。
   */
  export interface PgComponentConfig {
    id: number | string;
    type: string;
    source: string;
    name: string;
    groupName: string;
    sort: number;
    disabled: number;
    childTypes: string[] | null;
    createdAt: string;
    updatedAt: string;
  }

  /** 列表筛选参数（前端契约）：接口**没有请求体**，这些后端一律忽略（见文件头说明） */
  export interface ListQuery {
    source?: string;
    groupName?: string;
    disabled?: number;
  }

  /**
   * 写方向 body：`POST /component-configs/update` 收的是**整个实体**（快照里没有 *UpdateDTO），
   * 只送改动字段即可。`disabled` 写方向转 1/0；`childTypes` 允许 null（后端语义：不限制）。
   * 索引签名兜住域类型独有的字段（remoteUrl / remoteCssUrl / override），原样透传、后端忽略。
   */
  export interface UpdateDTO extends Partial<Omit<PgComponentConfig, 'id' | 'disabled' | 'childTypes'>> {
    id: string;
    disabled?: number;
    childTypes?: string[] | null;
    [extraDomainField: string]: unknown;
  }
}

/**
 * 组件配置只有 list / update 两个接口：配置由服务端按注册表播种，没有创建者概念，
 * 新建 / 详情 / 删除在后端无语义（已删）。停用请用 `disabled` 字段。
 * 三处形状差异在本文件（数据入口）收敛：
 * 1. `disabled` 后端 integer 0/1 → 布尔：ElSwitch 拿到非严格布尔会在挂载时自己 emit change；
 * 2. `childTypes` 后端扁平 `string[]`，**不**还原成按插槽分组（后端没有这一维）；
 * 3. `/component-configs/list` 无请求体，source / groupName 等参数被忽略，筛选在本入口做。
 */
function toComponentConfigItem(configItem: ComponentConfigApi.PgComponentConfig): ComponentConfigItem {
  const rawDisabled: unknown = configItem.disabled;
  const rawChildTypes: unknown = configItem.childTypes;
  return {
    ...configItem,
    id: toStringId(configItem.id),
    source: configItem.source === 'custom' ? 'custom' : 'system',
    disabled: rawDisabled === 1 || rawDisabled === '1' || rawDisabled === true,
    // null 表示「不限制」，与空数组不等价，所以这里不用 toStringArray（它会把 null 变成 []）
    childTypes: Array.isArray(rawChildTypes) ? toStringArray(rawChildTypes) : null,
  };
}

export async function getComponentConfigListApi(params?: ComponentConfigApi.ListQuery): Promise<ComponentConfigItem[]> {
  const rows = await requestClient.post<ComponentConfigApi.PgComponentConfig[]>('/component-configs/list');
  if (!Array.isArray(rows)) return [];

  let configItems = rows.map(toComponentConfigItem);
  if (params?.source) configItems = configItems.filter((configItem) => configItem.source === params.source);
  if (params?.groupName) configItems = configItems.filter((configItem) => configItem.groupName === params.groupName);
  if (params?.disabled !== undefined) {
    configItems = configItems.filter((configItem) => (configItem.disabled ? 1 : 0) === params.disabled);
  }
  return configItems;
}

export async function updateComponentConfigApi(
  id: string,
  partial: Partial<ComponentConfigItem>,
): Promise<ComponentConfigItem> {
  const { disabled, ...rest } = partial;
  const body: ComponentConfigApi.UpdateDTO = {
    ...rest,
    id,
    ...(disabled === undefined ? {} : { disabled: disabled ? 1 : 0 }),
  };
  return toComponentConfigItem(
    await requestClient.post<ComponentConfigApi.PgComponentConfig>('/component-configs/update', body),
  );
}
