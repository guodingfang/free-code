import type { EnvKey } from '@free-code/types';
import { ENV_KEYS, ENV_SHORT_LABELS } from '@free-code/types';
import type { EnvForm } from './types';
import { cloneHeaderRows, headerRowsEqual } from './headerRow';

/**
 * 跨环境导入模块配置：只改本地表单草稿，保存前不落库。
 *
 * 请求头是逐条手填的重活，四个环境通常只差「常量 / 读存储」；地址前缀与 Base URL 恰恰是按环境区分的，
 * 所以默认只导请求头，整份导入要显式选。
 */

export type ImportScope = 'headers' | 'all';

export const isImportScope = (value: unknown): value is ImportScope => value === 'headers' || value === 'all';

/** 可作为来源的环境：除自身以外的全部环境 */
export function importSourcesOf(target: EnvKey): EnvKey[] {
  return ENV_KEYS.filter((key) => key !== target);
}

/** 下拉项文案：`从「测试」导入请求头` */
export function importCommandLabel(source: EnvKey, scope: ImportScope): string {
  const label = ENV_SHORT_LABELS[source];
  return scope === 'all' ? `从「${label}」导入整份配置` : `从「${label}」导入请求头`;
}

/** 下拉项 command：`headers:test` / `all:test`，非法返回 null */
export function parseImportCommand(command: string): { scope: ImportScope; source: EnvKey } | null {
  const [scopeText, sourceText] = String(command ?? '').split(':');
  if (!isImportScope(scopeText)) return null;
  if (!(ENV_KEYS as readonly string[]).includes(sourceText)) return null;
  return { scope: scopeText, source: sourceText as EnvKey };
}

/**
 * 把 `source` 环境导入到 `target`（就地改 target）。
 *
 * 请求头始终深拷贝：导入后继续编辑不会改到来源环境。
 * 返回 target 是否真的变了，供调用方决定要不要提示「无变化」。
 */
export function importEnvForm(target: EnvForm, source: EnvForm, scope: ImportScope): boolean {
  if (!target || !source) return false;
  const headersChanged = !headerRowsEqual(target.headerRows, source.headerRows);
  const addressChanged =
    scope === 'all' &&
    (target.apiPrefix !== source.apiPrefix ||
      target.baseUrl !== source.baseUrl ||
      (target.timeout ?? undefined) !== (source.timeout ?? undefined));

  target.headerRows = cloneHeaderRows(source.headerRows);
  if (scope === 'all') {
    target.apiPrefix = source.apiPrefix;
    target.baseUrl = source.baseUrl;
    target.timeout = source.timeout;
  }
  return headersChanged || addressChanged;
}
