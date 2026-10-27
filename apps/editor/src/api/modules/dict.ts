import type { DictEntry, DictItem, DictListResult } from '@free-code/types';
import { requestClient } from '@/api/request';
import type { WirePage } from '../normalize';
import { toNumber, toStringArray, toStringIds, withTotal } from '../normalize';

export namespace DictApi {
  /**
   * 后端 PgDict（快照 #/components/schemas/PgDict）里编辑器用得到的字段。与
   * `apps/admin/src/api/modules/dict.ts` 同一份快照，两处与域类型 `DictItem` 不一样：
   *
   *  1. `id` 与 `moduleIds[]` 的元素是 **integer**，前端类型是 string / string[] —— 属性面板拿
   *     `dict.moduleIds` 与页面/模块的 moduleId 比较，两侧必须同型；
   *  2. `items` 是 `Array<Map<String,String>>` —— 每个值都只能是**字符串**，所以 `sort`
   *     （域类型是 number）读回来要转（见 `toDictEntry`）。
   *
   * 字典与模块多对多：**空数组 = 全局字典**。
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
 * wire 的 `Map<String,String>` → 域类型 `DictEntry`：`sort` 取回数字。
 * `ext` 不还原 —— 后端存的是字符串映射，一个对象进去出不来（写了也是假数据）。
 */
function toDictEntry(raw: Record<string, string>): DictEntry {
  const entry: DictEntry = { code: String(raw.code ?? ''), label: String(raw.label ?? '') };
  const rawSort: unknown = raw.sort;
  if (rawSort !== undefined && rawSort !== null) entry.sort = toNumber(rawSort);
  return entry;
}

/**
 * PgDict → 域类型 DictItem：id / moduleIds 转 string，items 收口。
 *
 * `moduleIds` 缺失时给空数组（不是 `null`）：编辑器按「空数组 = 全局字典」分流，
 * 保持与 admin 侧同一口径。
 */
function toDictItem(dict: DictApi.PgDict): DictItem {
  return {
    ...dict,
    moduleIds: toStringArray(dict.moduleIds),
    items: Array.isArray(dict.items) ? dict.items.map(toDictEntry) : [],
  };
}

/**
 * 编辑器侧字典列表（供属性面板「字典」绑定来源选择 dictType）。
 * 按模块作用域过滤：传 moduleId 时查「关联该模块」的字典（moduleIds 单元素）；不传返回全部
 *（后端对空 moduleIds 不加模块条件，所以干脆不送这个键）。
 *
 * 取不到时给空列表（今天 `code !== 0 → { list: [], total: 0 }` 同款）。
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
