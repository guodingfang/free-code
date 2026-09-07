import type { ApiDefinition } from '@free-code/types';

/**
 * 从 ApiDefinition / 运行时快照推导「可被消费的源字段」候选 —— data-mapping 模式专用。
 * 第一阶段不引入契约（ApiContract）：字段候选直接从现有样例推断，够用于：
 *   - 图上字段级边的 resolved 判定；
 *   - 面板「源字段」下拉选项。
 *
 * 取值优先级：mockData → static data → 运行时 apiStates[id].data（带 result.data 信封时解包）。
 */

/** 判定一个对象是否是「纯数据对象」 */
function isPlainObject(v: unknown): v is Record<string, any> {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

/**
 * 解出接口响应的数据载荷：
 * - sourceType='static' → def.data 即载荷；
 * - sourceType='api' → 优先 mockData；若带 result.data 且 mockData 是信封（含该路径）则解包络；
 *   否则退回原始值。
 * 运行时数据由调用方经 apiStates 传入并优先（编辑态下接口可能已真实加载）。
 */
export function payloadOfApi(def: ApiDefinition | undefined, liveData?: unknown): unknown {
  if (liveData !== undefined) return liveData;
  if (!def) return undefined;
  if (def.sourceType === 'static') return def.data;
  if (def.mockData !== undefined) {
    const raw: unknown = def.mockData;
    const dataPath = def.result?.data;
    if (dataPath && isPlainObject(raw)) {
      const unwrapped = raw[dataPath];
      if (unwrapped !== undefined) return unwrapped;
    }
    return raw;
  }
  return undefined;
}

/** 取「一行」对象键：数据行的可消费字段。数组元素或数组项对象，均取第一层对象键。 */
function rowKeysOfOne(row: unknown): string[] {
  if (!isPlainObject(row)) return [];
  return Object.keys(row).filter((k) => {
    const v = row[k];
    // 嵌套对象/数组不作为行级标量字段（对象里还能继续下钻，此处不展开）
    return v === null || typeof v !== 'object';
  });
}

/**
 * 载荷 → 候选源字段集合。
 * - 顶层是数组 → 数组元素对象键（行字段）；
 * - 顶层是对象 → 值为「对象数组」的键的数组项键（如 data.list 的行字段）+ 顶层标量键
 *   （如分页 total / 单值 dataField 之外），避免把包裹键本身当字段。
 */
export function candidateRowKeys(payload: unknown): string[] {
  if (!payload) return [];
  const keys = new Set<string>();
  if (Array.isArray(payload)) {
    rowKeysOfOne(payload[0]).forEach((k) => keys.add(k));
    return Array.from(keys);
  }
  if (isPlainObject(payload)) {
    Object.keys(payload).forEach((k) => {
      const v = payload[k];
      if (Array.isArray(v)) {
        rowKeysOfOne(v[0]).forEach((rk) => keys.add(rk));
      } else if (v === null || typeof v !== 'object') {
        keys.add(k);
      }
    });
  }
  return Array.from(keys);
}

/** 便捷组合：给定 def 与运行时数据，返回候选字段数组（可能为空）。 */
export function candidateKeysOfApi(def: ApiDefinition | undefined, liveData?: unknown): string[] {
  return candidateRowKeys(payloadOfApi(def, liveData));
}
