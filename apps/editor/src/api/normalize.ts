/**
 * 后端整数字段 → 前端类型的收敛工具（editor 侧）。
 *
 * 与 `apps/admin/src/api/normalize.ts` 是同一份东西的两份拷贝（各 app 的 api 层本就不共享，
 * 见 CLAUDE.md「各 app 的 API client 放各自 src/api/*」）。改这里时记得同步那边。
 *
 * 转换必须做，不是洁癖：`PgDataSource` / `PgVariable` / `PgDict` / `PgComponent` 的
 * id、moduleId、status 在后端都是 integer，而前端类型是 string / `'enabled' | 'disabled'`。
 * 编辑器里到处是跨实体比较（`modules.some((module) => module.id === moduleId)`、
 * `styleSetIds.includes(styleSet.id)`），两侧不同型就永远匹配不上。
 */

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
