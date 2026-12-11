/**
 * 页面访问路径的规范化与校验。
 *
 * 地址形态：`/<模块 slug>/<页面路径>`，如 `/new-energy-shaanxi/long-term-trade/Positon-overview`。
 * 后端唯一性靠 `path_norm`（本文件的 `normalizePagePath` 结果），**前后端必须逐字一致**，
 * 否则会出现「前端说没重复、后端说重复」。契约见 `docs/后端配合清单-页面路径访问.md`。
 *
 * 约定：
 * - `path` 存原文（保留大小写，如 `Positon-overview`），用于展示与生成链接；
 * - 比较与唯一索引走规范化值（小写、去首尾斜杠、合并连续斜杠）。
 */

/** 允许的字符：小写会由 normalize 统一，这里按原文校验，大写也放行 */
const ALLOWED_CHARS = /^[A-Za-z0-9\-_./]+$/;
const MAX_LENGTH = 255;

export interface PagePathCheck {
  ok: boolean;
  /** 规范化后的值（用于唯一性比较与后端 `path_norm`） */
  normalized: string;
  /** 不合法时的可读原因；`ok: true` 时为空 */
  error: string;
}

/**
 * 规范化：小写 → 合并连续 `/` → 去首尾 `/`。
 *
 * 与后端 `path_norm` 生成规则一一对应，**改动这里必须同步后端**。
 */
export function normalizePagePath(input: string | null | undefined): string {
  return String(input ?? '')
    .trim()
    .toLowerCase()
    .replace(/\/{2,}/g, '/')
    .replace(/^\/+|\/+$/g, '');
}

/** 校验并规范化；返回规范化值供保存与比较 */
export function checkPagePath(input: string | null | undefined): PagePathCheck {
  const raw = String(input ?? '').trim();
  const normalized = normalizePagePath(raw);

  if (!normalized) return { ok: false, normalized: '', error: '路径不能为空' };
  if (normalized.length > MAX_LENGTH) return { ok: false, normalized, error: `路径不能超过 ${MAX_LENGTH} 个字符` };
  if (!ALLOWED_CHARS.test(raw)) {
    return { ok: false, normalized, error: '只能包含字母、数字、- _ . / 这些字符' };
  }
  // 防路径穿越：`.` / `..` 段一律拒绝
  if (normalized.split('/').some((segment) => segment === '.' || segment === '..')) {
    return { ok: false, normalized, error: '路径不能包含 . 或 .. 段' };
  }
  if (normalized.split('/').some((segment) => !segment)) {
    return { ok: false, normalized, error: '路径不能有空段（如 a//b）' };
  }
  return { ok: true, normalized, error: '' };
}

/** 完整的对外地址；缺模块 slug 或缺路径时返回空串（此时不可用路径访问） */
export function buildPagePathUrl(moduleSlug: string | null | undefined, pagePath: string | null | undefined): string {
  const slug = String(moduleSlug ?? '').trim();
  const normalized = normalizePagePath(pagePath);
  if (!slug || !normalized) return '';
  return `/${slug}/${normalized}`;
}
