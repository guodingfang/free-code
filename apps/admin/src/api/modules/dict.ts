import type { DictEntry, DictItem, DictListResult } from '@free-code/types';
import { requestClient } from '@/api/request';
import { toNumber, toStringId, withTotal } from '../normalize';
import type { WirePage } from '../normalize';

export namespace DictApi {
  /**
   * 后端 PgDict（快照 #/components/schemas/PgDict）。三处与域类型 DictItem 不一样：
   *
   *  1. `id` / `moduleId` 是 **integer**，前端类型是 string。字典列表按「全局(moduleId 为空) / 某模块」
   *     分组展示，`modules.find((module) => module.id === dict.moduleId)` 这类比较要求两侧同型，
   *     否则模块名一栏只会显示裸 id。
   *  2. `items` 是 `Array<Map<String,String>>` —— 每个值都只能是**字符串**，所以 `sort`（域类型是
   *     number）读回来要转，`ext`（域类型是对象）后端**根本存不下**（见计划「只记录在案」#4）。
   *  3. `moduleId` 在规格里是**必填** —— 也就是说 API 层没有「全局字典」，但前端有这一档（见 `ListQuery`）。
   */
  export interface PgDict {
    id: string;
    dictType: string;
    dictTypeName: string;
    moduleId: number;
    items: Array<Record<string, string>>;
    remark: string;
    createdAt: string;
    updatedAt: string;
  }

  /**
   * 后端 DictListDTO。
   *
   * `moduleId` 这里按**前端约定**声明成 string：视图的筛选值有空串（全局）与 `'all'`（全部）两个
   * 哨兵值，后端并不认识它们（规格里是 Long）—— 这是既有的前后端约定缺口，本次只记录不改。
   */
  export interface ListQuery {
    keyword?: string;
    page: number;
    pageSize: number;
    moduleId?: string;
  }

  /** 后端 DictCreateDTO */
  export interface CreateDTO {
    dictType: string;
    dictTypeName: string;
    moduleId: number | null;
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

/** PgDict → 域类型 DictItem：id / moduleId 转 string，items 收口 */
function toDictItem(dict: DictApi.PgDict): DictItem {
  const rawModuleId: unknown = dict.moduleId;
  return {
    ...dict,
    moduleId: rawModuleId === null || rawModuleId === undefined ? null : toStringId(rawModuleId),
    items: Array.isArray(dict.items) ? dict.items.map(toDictEntry) : [],
  };
}

/** 字典列表（关键字/模块 + 分页；moduleId 空=全局，'all'=全部） */
export async function getDictListApi(params: DictApi.ListQuery): Promise<DictListResult> {
  const page = await requestClient.post<WirePage<DictApi.PgDict>>('/dicts/list', params);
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
  moduleId?: string | null;
  items?: DictEntry[];
  remark?: string;
}): Promise<DictItem> {
  const body: DictApi.CreateDTO = {
    ...data,
    moduleId: data.moduleId === null || data.moduleId === undefined ? null : Number(data.moduleId),
    items: toWireItems(data.items),
  };
  return toDictItem(await requestClient.post<DictApi.PgDict>('/dicts', body));
}

export async function updateDictApi(
  id: string,
  partial: Partial<Pick<DictItem, 'dictType' | 'dictTypeName' | 'moduleId' | 'items' | 'remark'>>,
): Promise<DictItem> {
  const { moduleId, items, ...rest } = partial;
  const body: Omit<DictApi.UpdateDTO, 'id'> = {
    ...rest,
    // 只送调用方显式给过的字段：局部更新不该把没提的字段一起覆盖掉
    ...(moduleId === undefined ? {} : { moduleId: moduleId === null ? null : Number(moduleId) }),
    ...(items === undefined ? {} : { items: toWireItems(items) ?? [] }),
  };
  return toDictItem(await requestClient.post<DictApi.PgDict>('/dicts/update', { id, ...body }));
}

export async function deleteDictApi(id: string): Promise<void> {
  await requestClient.post('/dicts/delete', { id });
}
