export type StatDirection = 'up' | 'down' | 'none';

export interface StatCompare {
  numeric?: number;
  direction: StatDirection;
  text: string;
}

/** 数值展示：0 / false 正常展示，只有空值回落 -- */
export function displayStatValue(value: unknown): string {
  if (value === undefined || value === null || value === '') return '--';
  return String(value);
}

/**
 * 对比值解析：正数补 +，负数保留 -，数字按 suffix 补单位；非数字原样展示、不画箭头。
 * 箭头按涨红跌绿（国内口径）：正数 = up、负数 = down。
 */
export function resolveStatCompare(raw: unknown, suffix = '%'): StatCompare {
  const text = raw === undefined || raw === null ? '' : String(raw).trim();
  if (!text || text === '--') return { direction: 'none', text: '--' };

  const numeric = Number(text.replace(/,/g, '').replace(/%$/, ''));
  if (!Number.isFinite(numeric)) return { direction: 'none', text };

  const unit = String(suffix ?? '');
  const withUnit = unit && text.endsWith(unit) ? text : `${text}${unit}`;
  const display = numeric > 0 && !withUnit.startsWith('+') ? `+${withUnit}` : withUnit;
  const direction: StatDirection = numeric > 0 ? 'up' : numeric < 0 ? 'down' : 'none';
  return { numeric, direction, text: display };
}
