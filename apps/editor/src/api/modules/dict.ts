import type { DictEntry, DictItem, DictListResult } from '@free-code/types';
import { requestClient } from '@/api/request';
import type { WirePage } from '../normalize';
import { toNumber, toStringArray, toStringIds, withTotal } from '../normalize';

export namespace DictApi {
  /**
   * PgDictWire 与 admin 同快照：id / moduleIds 是 integer，items 是 Map<String,String>，空 moduleIds = 全局。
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
}

/**
 * Map → DictEntry 并还原 sort；ext 不还原（后端存字符串映射，对象进去出不来）。
 */
function toDictEntry(raw: Record<string, string>): DictEntry {
  const entry: DictEntry = { code: String(raw.code ?? ''), label: String(raw.label ?? '') };
  const rawSort: unknown = raw.sort;
  if (rawSort !== undefined && rawSort !== null) entry.sort = toNumber(rawSort);
  return entry;
}

/**
 * PgDict → DictItem：id / moduleIds 转 string，moduleIds 缺失给 []（空数组 = 全局）。
 */
function toDictItem(dict: DictApi.PgDict): DictItem {
  return {
    ...dict,
    moduleIds: toStringArray(dict.moduleIds),
    items: Array.isArray(dict.items) ? dict.items.map(toDictEntry) : [],
  };
}

/**
 * 编辑器侧字典列表；不传 moduleId 就不送 moduleIds，取不到给空列表。
 */
export async function getDictListApi(moduleId?: string | null): Promise<DictListResult> {
  const page = await requestClient.post<WirePage<DictApi.PgDict> | null>('/dicts/list', {
    ...(moduleId ? { moduleIds: toStringIds([moduleId]) } : {}),
    page: 1,
    pageSize: 200,
  });
  const { list, total } = withTotal(page);
  return { list: list.map(toDictItem), total };
}
