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
 * 组件配置只有两个接口（`/component-configs/list`、`/component-configs/update`）。
 *
 * 组件配置是**服务端按组件注册表播种**的：一个组件类型一行，`PgComponentConfig` 没有
 * 「创建者」概念。所以「新建 / 按 id 查一条 / 删除」在后端没有语义 ——
 * 之前这里有过 createComponentConfig / getComponentConfigDetail / deleteComponentConfig
 * 三个函数，规格里从来没有对应接口，且都没有调用方（deleteComponentConfig 只有一处死导入），
 * 已删除。要停用某个组件请用 `disabled` 字段（即 updateComponentConfig）。
 *
 * 另外三处形状差异一律在本文件（数据入口）收敛：
 *
 *  1. `disabled` 后端是 integer 0/1，前端是布尔。必须转 —— ElSwitch 拿到非严格布尔的
 *     modelValue 会在**挂载时**自己 emit 一次 change（详见 `api/menu.ts` 的注释）。
 *  2. `childTypes` 后端是**扁平**的 `string[]`（`PgComponentConfig.childTypes`），
 *     前端类型同样是扁平列表。这里**不做** `{ 插槽: [...] }` 的还原：后端没有"按插槽限制"这一维，
 *     凭空造出来就是编数据。
 *  3. `POST /component-configs/list` **没有请求体**，source / groupName / disabled 这些参数
 *     后端一律忽略。所以筛选挪到入口做 —— 不筛的话「系统组件」页会把自定义组件也列出来。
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
