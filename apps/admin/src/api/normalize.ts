/**
 * 后端整数字段 → 前端类型的收敛工具（admin 侧）。
 *
 * 为什么集中放这里：规格里 `status` 在 PgModule / PgStyleSet / PgDataSource / PgVariable /
 * PgComponent / PgComponentConfig 上**都是 integer**，而前端一律是 `'enabled' | 'disabled'`
 * （或四态枚举）。同一个转换散在 6 个文件里迟早会分叉，所以只留一份。
 *
 * 转换必须做，不是洁癖：
 *  - `ElSwitch` 拿到非严格布尔的 modelValue 会在**挂载时**自己 emit 一次 change，
 *    绑写操作就等于进页面即批量写（详见 `api/menu.ts` 的注释）。
 *  - 跨实体比较（`modules.find((module) => moduleIds.includes(module.id))`）要求两侧同型，
 *    否则永远匹配不上、下拉框显示成一串裸 id。
 */

import type { ListResult } from '@free-code/types';

/** integer / 字符串 / 布尔 → 'enabled' | 'disabled'。缺失或未知值按**启用**（后端默认是启用）。 */
export function toEnabledStatus(raw: unknown): 'enabled' | 'disabled' {
  return raw === 0 || raw === '0' || raw === false || raw === 'disabled' ? 'disabled' : 'enabled';
}

/** 'enabled' | 'disabled' → integer 1/0（写方向） */
export function toEnabledStatusCode(status: unknown): number {
  return status === 'disabled' ? 0 : 1;
}

/** 后端整型 id → 前端 string。缺失时给空串而不是 "undefined"。 */
export function toStringId(raw: unknown): string {
  return raw === null || raw === undefined ? '' : String(raw);
}

/** 后端可能给字符串的数字字段（如 `PgComponent.version` 在规格里是 string）→ number */
export function toNumber(raw: unknown, fallback = 0): number {
  const value = Number(raw);
  return Number.isFinite(value) ? value : fallback;
}

/** 后端可能给 null 的数组字段 → 数组 */
export function toStringArray(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.map((item) => String(item)) : [];
}

/**
 * 写方向的 id 数组：**原样按字符串送**，不做数值转换。
 *
 * 规格里 `moduleIds` 是 `array<integer(int64)>`，但那是 Java 侧的类型：Jackson 默认允许把
 * 数字字符串（`"3"`）反序列化成 Long，所以 `["3"]` 与 `[3]` 后端都认。反过来 `Number(id)`
 * 是**会改数据**的：JS 的安全整数只到 2^53-1（16 位），雪花 id 有 19 位，
 * `Number("1789…")` 会静默改掉末几位 —— 后端收到的是另一个 id，前端毫无察觉。
 * 与 `modules/user.ts` 的 `roleIds`（DTO 里是 `int64[]`，两个方向都不转）同一做法。
 *
 * 空值/空串直接丢弃：它们送过去只会换来一个业务失败。
 */
export function toStringIds(raw: unknown): string[] {
  return Array.isArray(raw)
    ? raw
        .filter((item) => item !== null && item !== undefined)
        .map((item) => String(item))
        .filter((value) => value.trim() !== '')
    : [];
}

/**
 * 后端分页信封 `{ list, total }`。
 *
 * `total` 在规格里是 `integer(int64)`，而快照 README 的已知限制 5 说 Long 会序列化成**字符串**
 * （id 就是这样）。**未实测**，所以按「字符串或数字」声明，收口一律走 `withTotal`。
 */
export interface WirePage<T> {
  list: T[];
  total: string | number;
}

/**
 * 后端 `{ list, total }` → 前端 `ListResult`。
 *
 * `total` 必须收成 number：分页组件拿到 `"12"` 也许还能算，但 `total === 0`、`total > 0`
 * 这类判断会静默错掉。`list` 缺失（后端给 null 或字段名不对）时给空数组而不是 undefined，
 * 免得调用方在 `.map` 上炸掉。
 */
export function withTotal<T>(wire: WirePage<T> | null | undefined): ListResult<T> {
  const list = wire?.list;
  return {
    list: Array.isArray(list) ? list : [],
    total: toNumber(wire?.total),
  };
}
