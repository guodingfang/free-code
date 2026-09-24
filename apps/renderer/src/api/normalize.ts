/**
 * 后端字段 → 前端类型的收敛工具（renderer 侧）。
 *
 * 与 `apps/editor/src/api/normalize.ts` / `apps/admin/src/api/normalize.ts` 是同一套东西的拷贝
 * （各 app 的 api 层本就不共享，见 CLAUDE.md「各 app 的 API client 放各自 src/api/*」）。
 *
 * ⚠️ 这里**只保留 renderer 真正用到**的三个（editor/admin 那份还带 `toNumber` /
 * `toEnabledStatusCode` / `WirePage` / `withTotal`，那些对应分页列表与写方向 —— renderer 只有
 * 详情类读接口，一个都用不上）。等真有需要再加，别整份照搬。
 */

/** integer / 字符串 / 布尔 → 'enabled' | 'disabled'。缺失或未知值按**启用**（后端默认是启用）。 */
export function toEnabledStatus(raw: unknown): 'enabled' | 'disabled' {
  return raw === 0 || raw === '0' || raw === false || raw === 'disabled' ? 'disabled' : 'enabled';
}

/** 后端整型 id → 前端 string。缺失时给空串而不是 "undefined"。 */
export function toStringId(raw: unknown): string {
  return raw === null || raw === undefined ? '' : String(raw);
}

/** 后端可能给 null 的数组字段 → 数组 */
export function toStringArray(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.map((item) => String(item)) : [];
}
