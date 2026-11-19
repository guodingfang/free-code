/**
 * Agent 面板的展示格式化：后端 `created_at` 是 UTC ISO，统一转北京时间展示。
 * 保持纯函数（不依赖 Vue / EP），便于单测。
 */

const beijingFormatter = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** UTC ISO → `YYYY-MM-DD HH:mm`（北京时间）；空值或非法时间给 `—`，不抛错 */
export function formatBeijingTime(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const picked: Record<string, string> = {};
  beijingFormatter.formatToParts(date).forEach((part) => {
    picked[part.type] = part.value;
  });
  return `${picked.year}-${picked.month}-${picked.day} ${picked.hour}:${picked.minute}`;
}

/**
 * 会话列表的相对时间：今天给「HH:mm」、昨天给「昨天」、更早给日期。
 * 列表一行放不下完整时间，绝对时间放在 title 里。
 */
export function formatRelativeTime(value?: string | null, now: number = Date.now()): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const diff = now - date.getTime();
  const minute = 60 * 1000;
  if (diff < minute) return '刚刚';
  if (diff < 60 * minute) return `${Math.floor(diff / minute)} 分钟前`;
  if (diff < 24 * 60 * minute) return `${Math.floor(diff / (60 * minute))} 小时前`;
  const days = Math.floor(diff / (24 * 60 * minute));
  if (days === 1) return '昨天';
  if (days < 7) return `${days} 天前`;
  const full = formatBeijingTime(value);
  return full === '—' ? '' : full.slice(0, 10);
}

/** 步骤耗时：18.8s / 2s / 1分32秒 */
export function formatDuration(ms?: number | null): string {
  if (ms == null || !Number.isFinite(ms) || ms < 0) return '—';
  if (ms < 1000) return `${Math.round(ms)}ms`;
  const seconds = ms / 1000;
  if (seconds < 60) return `${Number(seconds.toFixed(1))}s`;
  const minutes = Math.floor(seconds / 60);
  const rest = Math.round(seconds - minutes * 60);
  return `${minutes}分${rest}秒`;
}

/** 历史列表里的目标摘要：把换行压成空格并截断 */
export function truncateText(text?: string | null, max = 60): string {
  const normalized = String(text || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!normalized) return '';
  return normalized.length > max ? `${normalized.slice(0, max)}…` : normalized;
}

/** approve 的默认页面名：取目标前 60 字，避免把整段需求写成标题 */
export function defaultPageName(goal: string): string {
  const normalized = truncateText(goal, 60);
  return normalized || 'Agent 生成页面';
}
