import type { PageVersionValue } from '@free-code/types';

/**
 * 页面版本号的唯一格式化口径。
 *
 * 后端当前发 int32（`14`），语义化版本落地后同名字段是字符串（`"1.0.14"`），
 * 中间态两种都可能出现，所以读取一律过这里，不要在各处拼 `v${version}`。
 */

/** 后端还是 int32 时把整数当补丁位：`14` → `1.0.14` */
export const LEGACY_PAGE_VERSION_MAJOR_MINOR = '1.0';

/**
 * 语义化版本的三档升级：
 * - patch 修复 bug / 文案调整，升末位（1.0.14 → 1.0.15）
 * - minor 新增功能且向后兼容，升中间位（1.0.15 → 1.1.0）
 * - major 不兼容改动（页面重构、数据契约变了），升首位（1.1.0 → 2.0.0）
 */
export type PageVersionBump = 'patch' | 'minor' | 'major';

/** 三档升级的展示文案；发布弹窗直接拿它渲染，保证两个 app 口径一致 */
export const PAGE_VERSION_BUMPS: Array<{
  value: PageVersionBump;
  /** 分段控件上的短标签 */
  label: string;
  /** 选中后的结果徽标，比 label 多说一个量级 */
  chip: string;
  hint: string;
}> = [
  { value: 'patch', label: '修复', chip: '修复', hint: '修 bug、调文案，只动末位' },
  { value: 'minor', label: '功能', chip: '功能升级', hint: '新增功能、向后兼容，中间位 +1、末位归零' },
  { value: 'major', label: '不兼容', chip: '不兼容变更', hint: '页面重构或数据契约变了，首位 +1、其余归零' },
];

/** 从未发布过的页面从 1.0.0 起步 */
export const FIRST_PAGE_VERSION = '1.0.0';

/** 归一成 `x.y.z`；无法识别时原样返回（预发布后缀等），空值返回 null */
export function normalizePageVersion(value?: PageVersionValue | null): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') {
    return Number.isInteger(value) && value >= 0 ? `${LEGACY_PAGE_VERSION_MAJOR_MINOR}.${value}` : null;
  }
  const text = String(value).trim().replace(/^v/i, '');
  if (!text) return null;
  if (/^\d+$/.test(text)) return `${LEGACY_PAGE_VERSION_MAJOR_MINOR}.${Number(text)}`;
  if (/^\d+\.\d+$/.test(text)) return `${text}.0`;
  return text;
}

/** 下一个版本号；带后缀或无法识别时返回 null，调用方按「新版本」兜底 */
export function bumpPageVersion(
  value: PageVersionValue | null | undefined,
  bump: PageVersionBump = 'patch',
): string | null {
  const normalized = normalizePageVersion(value);
  const matched = normalized ? /^(\d+)\.(\d+)\.(\d+)$/.exec(normalized) : null;
  if (!matched) return null;
  const major = Number(matched[1]);
  const minor = Number(matched[2]);
  const patch = Number(matched[3]);
  if (bump === 'major') return `${major + 1}.0.0`;
  if (bump === 'minor') return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}

/**
 * 发布弹窗要用的「下一个版本号」：永远给得出值。
 * 与 `bumpPageVersion` 的区别是拿不到当前版本（首次发布）时返回 1.0.0 而不是 null。
 */
export function planPageVersion(current: PageVersionValue | null | undefined, bump: PageVersionBump = 'patch'): string {
  return bumpPageVersion(current, bump) ?? FIRST_PAGE_VERSION;
}

/** 严格 `x.y.z`：发布弹窗的自定义输入只收这种，前后空格与 `v` 前缀先剥掉 */
export function isValidPageVersion(value: string | null | undefined): boolean {
  return /^\d+\.\d+\.\d+$/.test(
    String(value ?? '')
      .trim()
      .replace(/^v/i, ''),
  );
}

/** 去掉 `v` 前缀与空格，用于把用户输入写回请求体；非法输入原样返回，由调用方判 */
export function cleanPageVersionInput(value: string): string {
  return String(value ?? '')
    .trim()
    .replace(/^v/i, '');
}

/** 比较两个版本：a < b 返回负数。任一方不可解析返回 null（调用方不做「低于当前」告警） */
export function comparePageVersion(left?: PageVersionValue | null, right?: PageVersionValue | null): number | null {
  const toParts = (value?: PageVersionValue | null): number[] | null => {
    const normalized = normalizePageVersion(value);
    const matched = normalized ? /^(\d+)\.(\d+)\.(\d+)$/.exec(normalized) : null;
    return matched ? [Number(matched[1]), Number(matched[2]), Number(matched[3])] : null;
  };
  const leftParts = toParts(left);
  const rightParts = toParts(right);
  if (!leftParts || !rightParts) return null;
  for (let index = 0; index < 3; index += 1) {
    if (leftParts[index] !== rightParts[index]) return leftParts[index] - rightParts[index];
  }
  return 0;
}

/** 展示用：`v1.0.14`；拿不到版本号时给占位符 */
export function formatPageVersion(value?: PageVersionValue | null, fallback = '—'): string {
  const normalized = normalizePageVersion(value);
  return normalized ? `v${normalized}` : fallback;
}

/** 环境指针与版本记录可能一边是整数一边是字符串，比较必须走归一 */
export function isSamePageVersion(left?: PageVersionValue | null, right?: PageVersionValue | null): boolean {
  const normalizedLeft = normalizePageVersion(left);
  return normalizedLeft !== null && normalizedLeft === normalizePageVersion(right);
}

/**
 * 发布结果文案：后端未接受手填版本号时必须说清「实际生成的是哪个版本」，
 * 否则用户以为自己发的是 2.0.0，列表里却是 1.0.16。
 * 响应没带版本号（旧后端）时不给 mismatch，由调用方走兜底文案。
 */
export function describePublishVersion(
  requested: string | null | undefined,
  published: PageVersionValue | null | undefined,
  envLabel: string,
): { mismatch: boolean; text: string } {
  if (published === null || published === undefined) {
    return { mismatch: false, text: `发布成功，已部署到「${envLabel}」环境` };
  }
  const publishedText = formatPageVersion(published);
  if (requested && !isSamePageVersion(requested, published)) {
    return {
      mismatch: true,
      text: `已发布到「${envLabel}」环境，但后端生成的是 ${publishedText}（提交的是 ${formatPageVersion(requested)}）。版本号需后端支持 publish 入参 version 才能按手填生效。`,
    };
  }
  return { mismatch: false, text: `发布成功，${publishedText} 已部署到「${envLabel}」环境` };
}
