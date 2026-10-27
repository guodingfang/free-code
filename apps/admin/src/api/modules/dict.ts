import type { DictEntry, DictItem, DictListResult } from '@free-code/types';
import { requestClient } from '@/api/request';
import { toNumber, toStringArray, toStringIds, withTotal } from '../normalize';
import type { WirePage } from '../normalize';

export namespace DictApi {
  /**
   * 后端 PgDict（快照 #/components/schemas/PgDict）。三处与域类型 DictItem 不一样：
   *
   *  1. `id` 与 `moduleIds[]` 的元素都是 **integer**，前端类型是 string / string[]。字典列表按
   *     「全局(moduleIds 为空) / 某模块」分组展示，`modules.find((module) => module.id === moduleIds[i])`
   *     这类比较要求两侧同型，否则模块名一栏只会显示裸 id。
   *  2. `items` 是 `Array<Map<String,String>>` —— 每个值都只能是**字符串**，所以 `sort`（域类型是
   *     number）读回来要转，`ext`（域类型是对象）后端**根本存不下**（见计划「只记录在案」#4）。
   *  3. `moduleIds` 与模块多对多：**空数组 = 全局字典**（这一档没有对应的模块 id）。
   */
  export interface PgDict {
    id: string;
    dictType: string;
    dictTypeName: string;
    /** 归属模块（多对多；后端可能给 null，入口归一成 []） */
    moduleIds: Array<number | string> | null;
    items: Array<Record<string, string>>;
    remark: string;
    createdAt: string;
    updatedAt: string;
  }

  /**
   * 后端 DictListDTO。
   *
   * `moduleIds` 是**多选筛选**：空（或省略）= 不按模块过滤，非空 = 命中任一模块。
   * 注意「只要全局字典」不是一个可表达的筛选条件（全局是空数组，与空筛选同形）。
   */
  export interface ListQuery {
    keyword?: string;
    page: number;
    pageSize: number;
    moduleIds?: string[];
  }

  /** 后端 DictCreateDTO */
  export interface CreateDTO {
    dictType: string;
    dictTypeName: string;
    /** 空数组 = 全局字典；元素按字符串送（见 `toStringIds`：int64 转 number 会丢精度） */
    moduleIds: string[];
    items?: Array<Record<string, string>>;
    remark?: string;
  }

  /** 后端 DictUpdateDTO：只送改动字段（局部更新是前端契约，见 `updateDictApi`） */
  export interface UpdateDTO extends Partial<CreateDTO> {
    id: string;
  }
}

/**
 * wire 的 `Map<String,String>` → 域类型 DictEntry。
 *
 * `sort` 取回数字；`ext` 不还原 —— 后端存的是字符串映射，一个对象进去出不来（写了也是假数据）。
 */
function toDictEntry(raw: Record<string, string>): DictEntry {
  const entry: DictEntry = { code: String(raw.code ?? ''), label: String(raw.label ?? '') };
  const rawSort: unknown = raw.sort;
  if (rawSort !== undefined && rawSort !== null) entry.sort = toNumber(rawSort);
  return entry;
}

/** 域类型 DictEntry → wire：`sort` 必须转成字符串（见 PgDict 注释第 2 条），`ext` 丢弃 */
function toWireItems(entries: DictEntry[] | undefined): Array<Record<string, string>> | undefined {
  if (!entries) return undefined;
  return entries.map((entry) => {
    const item: Record<string, string> = { code: entry.code, label: entry.label };
    if (entry.sort !== undefined) item.sort = String(entry.sort);
    return item;
  });
}

/** PgDict → 域类型 DictItem：id / moduleIds 转 string，items 收口；moduleIds 缺失 = 全局 → [] */
function toDictItem(dict: DictApi.PgDict): DictItem {
  return {
    ...dict,
    moduleIds: toStringArray(dict.moduleIds),
    items: Array.isArray(dict.items) ? dict.items.map(toDictEntry) : [],
  };
}

/** 字典列表（关键字/模块 + 分页；moduleIds 空 = 不按模块筛选） */
export async function getDictListApi(params: DictApi.ListQuery): Promise<DictListResult> {
  const { moduleIds, ...rest } = params;
  const page = await requestClient.post<WirePage<DictApi.PgDict>>('/dicts/list', {
    ...rest,
    // 空数组 = 不加模块条件，所以干脆不送这个键（「全局字典」不是筛选条件）
    ...(moduleIds?.length ? { moduleIds: toStringIds(moduleIds) } : {}),
  });
  const { list, total } = withTotal(page);
  return { list: list.map(toDictItem), total };
}

export async function getDictDetailApi(id: string): Promise<DictItem | null> {
  const dict = await requestClient.get<DictApi.PgDict | null>('/dicts/detail', { params: { id } });
  return dict ? toDictItem(dict) : null;
}

export async function createDictApi(data: {
  dictType: string;
  dictTypeName: string;
  /** 空数组 = 全局字典 */
  moduleIds?: string[];
  items?: DictEntry[];
  remark?: string;
}): Promise<DictItem> {
  const { moduleIds, ...rest } = data;
  const body: DictApi.CreateDTO = {
    ...rest,
    moduleIds: toStringIds(moduleIds),
    items: toWireItems(data.items),
  };
  return toDictItem(await requestClient.post<DictApi.PgDict>('/dicts', body));
}

export async function updateDictApi(
  id: string,
  partial: Partial<Pick<DictItem, 'dictType' | 'dictTypeName' | 'moduleIds' | 'items' | 'remark'>>,
): Promise<DictItem> {
  const { moduleIds, items, ...rest } = partial;
  const body: Omit<DictApi.UpdateDTO, 'id'> = {
    ...rest,
    // 只送调用方显式给过的字段：局部更新不该把没提的字段一起覆盖掉
    ...(moduleIds === undefined ? {} : { moduleIds: toStringIds(moduleIds) }),
    ...(items === undefined ? {} : { items: toWireItems(items) ?? [] }),
  };
  return toDictItem(await requestClient.post<DictApi.PgDict>('/dicts/update', { id, ...body }));
}

export async function deleteDictApi(id: string): Promise<void> {
  await requestClient.post('/dicts/delete', { id });
}
