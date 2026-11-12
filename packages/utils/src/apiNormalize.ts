/**
 * 后端值 → 域类型收敛；ElSwitch 拿到非布尔会挂载即 emit，id / status 需同型。
 */

import type { ApiDefinition, ListResult } from '@free-code/types';

/** 缺失或未知值按启用（后端默认启用） */
export function toEnabledStatus(raw: unknown): 'enabled' | 'disabled' {
  return raw === 0 || raw === '0' || raw === false || raw === 'disabled' ? 'disabled' : 'enabled';
}

/** 写方向：enabled → 1 / disabled → 0 */
export function toEnabledStatusCode(status: unknown): number {
  return status === 'disabled' ? 0 : 1;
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

/** 数组原样返回；对象按值收集；其余返回空数组。旧页面里的 `{}` 集合靠它收敛。 */
export function asArray<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (raw && typeof raw === 'object') return Object.values(raw as Record<string, T>);
  return [];
}

/** 接口定义归一：旧 `sourceType: 'dataSource'` 转 `api`，缺 id 用记录 key 兜底。 */
export function normalizeApiDefinitions(raw: unknown): Record<string, ApiDefinition> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const apis: Record<string, ApiDefinition> = {};
  Object.entries(raw as Record<string, unknown>).forEach(([key, value]) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return;
    const api = { ...(value as Record<string, unknown>) } as unknown as ApiDefinition;
    const legacySourceType = (value as { sourceType?: unknown }).sourceType;
    if (legacySourceType === 'dataSource') api.sourceType = 'api';
    if (!api.id) api.id = key;
    apis[key] = api;
  });
  return apis;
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
