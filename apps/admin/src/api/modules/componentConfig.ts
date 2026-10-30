import type { ComponentConfigItem } from '@free-code/types';
import { requestClient } from '@/api/request';
import { toStringArray, toStringId } from '../normalize';

export namespace ComponentConfigApi {
  /**
   * 后端 PgComponentConfig：id / disabled 是 integer，source 是裸 string；childTypes 是扁平 `string[]`（后端无「按插槽限制」维度）。
   * 后端没有 `remoteUrl` / `remoteCssUrl` / `override`（那三个是 mock 时期编的）。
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

  /** 写方向 body：`POST /component-configs/update` 收整个实体（无 *UpdateDTO），只送改动字段；`disabled` 转 1/0，`childTypes` 允许 null（不限制）。 */
  export interface UpdateDTO extends Partial<Omit<PgComponentConfig, 'id' | 'disabled' | 'childTypes'>> {
    id: string;
    disabled?: number;
    childTypes?: string[] | null;
    [extraDomainField: string]: unknown;
  }
}

/**
 * 组件配置只有 list / update（服务端按注册表播种，无新建/详情/删除）。三处形状差异在此收敛：
 * `disabled` integer → 布尔（否则 ElSwitch 挂载时自己 emit）、`childTypes` 保持扁平、list 无请求体故筛选在此做。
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
