/**
 * 后端 → 域类型的收敛工具（三个 app 共用）。
 * 必须转换：ElSwitch 拿到非严格布尔会在挂载时 emit change（绑写操作即进页面就批量写）；
 * id / status 后端是 integer，前端跨实体比较要求 string / 枚举同型。
 */

import type { ListResult } from '@free-code/types';

/** 缺失或未知值按启用（后端默认启用） */
export function toEnabledStatus(raw: unknown): 'enabled' | 'disabled' {
  return raw === 0 || raw === '0' || raw === false || raw === 'disabled' ? 'disabled' : 'enabled';
}

/** 写方向：enabled → 1 / disabled → 0 */
export function toEnabledStatusCode(status: unknown): number {
  return status === 'disabled' ? 0 : 1;
}

/** 组件可见性：后端只有 public / private，缺失或未知按私有（最小暴露） */
export function toComponentVisibility(raw: unknown): 'public' | 'private' {
  return raw === 'public' ? 'public' : 'private';
}

export function toStringId(raw: unknown): string {
  return raw === null || raw === undefined ? '' : String(raw);
}

/** 规格里 number 字段可能以 string 下发 */
export function toNumber(raw: unknown, fallback = 0): number {
  const value = Number(raw);
  return Number.isFinite(value) ? value : fallback;
}

export function toStringArray(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.map((item) => String(item)) : [];
}

/** 写方向 id 数组按字符串原样送：`Number(id)` 会因超过 2^53 静默改掉雪花 id */
export function toStringIds(raw: unknown): string[] {
  return Array.isArray(raw)
    ? raw
        .filter((item) => item !== null && item !== undefined)
        .map((item) => String(item))
        .filter((value) => value.trim() !== '')
    : [];
}

/** 后端分页信封；`total` 规格是 int64，可能序列化成字符串 */
export interface WirePage<T> {
  list: T[];
  total: string | number;
}

/** `total` 必须收成 number（否则 `total === 0` 判断静默出错）；list 缺失给空数组 */
export function withTotal<T>(wire: WirePage<T> | null | undefined): ListResult<T> {
  const list = wire?.list;
  return {
    list: Array.isArray(list) ? list : [],
    total: toNumber(wire?.total),
  };
}
